const Sequelize = require('sequelize');
const sequelize = require('../../db/dbConnection').getSequelize();
const TransactionModel = require('./transactionModel');
const AccountModel = require('../accounts/accountModel');
const CurrencyModel = require('../../currencies/currencyModel');
const TransactionTypeModel = require('../transactionTypes/transactionTypeModel');
const RelatedTransactionModel = require('../relatedTransactions/relatedTransactionModel');

const Op = Sequelize.Op;

class TransactionRepo {
  static async getTransactions(skip, limit, whereQuery, accountWhereQuery) {
    return await TransactionModel.findAll({
      offset: skip,
      limit: limit,
      attributes: ['transactionId', 'transactionPostingDate', 'transactionValueDate', 'transactionAmount',
        'transactionCRDR', 'transactionNarrative', 'transactionRelatedTransactionId',
        'transactionModule', 'transactionTypeId', 'transactionLabel1', 'transactionLabel2',
        'transactionLabel3', 'transactionLabel4', 'transactionLabel5', 'transactionBillTransId'],
      include: [
        { model: AccountModel, as: 'account', attributes: ['accountNumber','accountCurrency'],
          include: [
            { model: CurrencyModel, as: 'currency', attributes: ['currencyRateAgainstBase', 
              'currencyDecimalPlace'] }
          ],
          where: accountWhereQuery,
        },
        { model: TransactionTypeModel, as: 'transactionType', attributes: ['typeName'] },
        { model: RelatedTransactionModel, as: 'relatedtransaction', 
          attributes: ['relatedTransactionType']
        }
      ],
      where: whereQuery,
      order: [ ['transactionPostingDate', 'DESC'] , ['transactionId', 'DESC'] ]
    });
  }

  static async getTransactionsCount(whereQuery, accountWhereQuery) {
    return await TransactionModel.count({
      include: [
        { model: AccountModel, as: 'account', attributes: ['accountNumber','accountCurrency'], 
          where: accountWhereQuery
        }
      ],
      where: whereQuery
    })
  }

  static async getTransaction(id) {
    return await TransactionModel.findByPk(id, {
      include: [
        { model: AccountModel, as: 'account', attributes: ['accountCurrency'],
          include: [
            { model: CurrencyModel, as: 'currency', attributes: ['currencyDecimalPlace'] }
          ]
        }
      ]
    });
  }

  static async getOppositeTransaction(whereQuery) {
    return await TransactionModel.findOne({
      include: [
        { model: AccountModel, as: 'account', attributes: ['accountCurrency'],
          include: [
            { model: CurrencyModel, as: 'currency', attributes: ['currencyDecimalPlace'] }
          ]
        }
      ],
      where: whereQuery
    });
  }

  static async addTransaction(transaction, dbTransaction) {
    return await TransactionModel.build(transaction).save({transaction: dbTransaction});
  }

  static async getTransactionsCountByTransactionType(typeId) {
    return await TransactionModel.count({
      where: {transactionTypeId: typeId}
    });
  }

  static async getTotalTransactionsGroupByType(whereQuery, currency) {
    return await TransactionModel.findAll({
      attributes: [
        [sequelize.fn('sum', sequelize.literal(
          'Round(transactionAmount*(case when transactionCRDR = \'Credit\' then 1 else -1 end),3)')), "total"]
        ,'transactionType.typeName', 'transactionType.typeId'],
      include: [
        { model: AccountModel, as: 'account', attributes: [],
          include: [
            { model: CurrencyModel, as: 'currency', attributes: [] }
          ], 
          where: {
            accountCurrency: currency
          }
        },
        { model: TransactionTypeModel, as: 'transactionType', attributes: [] }
      ],
      //group: [sequelize.literal('case when transactionTypeId is not null then transactionType.typeName else \'\' end')],
      group: [sequelize.literal('typeName'), sequelize.literal('typeId')],
      where: whereQuery,
      raw: true
    });
  }

  static async getTotalTransactionsGroupByLabel(label, currency, whereQuery) {
    let labelField = `transactionLabel${label}`;

    return await TransactionModel.findAll({
      attributes: [
        [sequelize.fn('sum', sequelize.literal(
          'Round(transactionAmount*(case when transactionCRDR = \'Credit\' then 1 else -1 end),3)')), "total"]
        ,[Sequelize.fn('COALESCE', Sequelize.col(labelField), ''), "label"]],
      include: [
        { model: AccountModel, as: 'account', attributes: [],
          include: [
            { model: CurrencyModel, as: 'currency', attributes: [] }
          ], 
          where: {
            accountCurrency: currency
          }
        }
      ],
      group: [Sequelize.fn('COALESCE', Sequelize.col(labelField), '')],
      where: {
        ...whereQuery
      },
      raw: true
    });
  }

  static async getSumTransactions(types, currency, dateFrom, dateTo){
    let whereQuery = {};
    let accountWhereQuery = {};
    // Transaction Type Id
    if(types) {
      //whereQuery.transactionTypeId = typeId;
      whereQuery.transactionTypeId = {
        [Op.in]: types
      }
    }
    //Currency
    if(currency)
      accountWhereQuery.accountCurrency = currency
    //Date Range
    if(dateFrom && dateTo)
      whereQuery.transactionPostingDate = { [Op.between] : [dateFrom, dateTo] };
    //whereQuery.
    let sum = await TransactionModel.findAll({
      attributes: [
        [sequelize.fn('sum', 
        sequelize.literal('transactionAmount*(case when transactionCRDR = \'Credit\' then 1 else -1 end)')),
         "total"]],
      include: [
        { model: AccountModel, as: 'account', attributes: [], where:accountWhereQuery},
      ],
      //group: [sequelize.literal('transactionAmount*(case when transactionCRDR = \'Credit\' then 1 else -1 end)')],
      where: whereQuery,
      raw: true
    });

    if(sum && Array.isArray(sum) && sum.length > 0) return sum[0].total;
    else return 0;
  }

  static async IsDepositTransactionExist(relatedId, originalTransId) {
    let transaction = await TransactionModel.findOne({
      where: {
        transactionId: {
          [Op.ne]: originalTransId
        },
        transactionRelatedTransactionId: relatedId
      }
    });
    return transaction?true:false;
  }

  static async getBalanceAsOfDate(whereQuery){
    return await TransactionModel.findOne({
      attributes: [ 
        [sequelize.fn("SUM", sequelize.literal(
          'Round(transactionAmount*(case when transactionCRDR = \'Credit\' then 1 else -1 end),3)'
          )), 'balanceSum'
        ]
      ],
      include: [
        { model: AccountModel, as: 'account', attributes: []},
      ],
      raw: true,
      where: {
        ...whereQuery
      }
    });
  }

  static async updateBillTransactionId(transactionId, billTransId, dbTransaction) {
    let transaction = await this.getTransaction(transactionId);
    if(!transaction) throw new Exception('TRANS_NOT_EXIST');

    transaction.transactionBillTransId = billTransId;
    transaction.save({transaction: dbTransaction});
  }

  static async updateBulkTransactionLabel(transactionIds, label, labelValue, forceUpdate){
    let labelField = `transactionLabel${label}`;
    
    let whereQuery = {};
    whereQuery.transactionId = {
      [Op.in]: transactionIds
    };

    if(!forceUpdate) whereQuery[labelField] = {
      [Op.or] : [
        {[Op.eq]: null},
        {[Op.eq]: ''}
      ]
    };

    return await TransactionModel.update({
      [labelField]: labelValue
    },{
      where: whereQuery
    })
  }
}

module.exports = TransactionRepo;
