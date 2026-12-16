import React, {useState} from 'react';
import { Table, OverlayTrigger, Tooltip, 
    Form, Row, Col, SplitButton, 
    Dropdown, Spinner, Button, Badge } from 'react-bootstrap';
import moment from 'moment';

import FormContainer from '../../common/FormContainer';
import LabelDropDown from '../../common/LabelDropDown';

import LabelRequest from '../../../axios/LabelRequest';

const initialState = {
    label: '',
    message: '',
    isLoading: false,
}

function TransactionExpenseTable (props) {
    const [formData, setFormData] = useState(initialState);
    const [labels, setLabels] = useState([]);

    if(!(props.transactions && Array.isArray(props.transactions) 
    && props.expenseDetails && Array.isArray(props.expenseDetails)))
        return null;

    const handleChange = (event) => {
        setFormData({
            ...formData,
            [event.target.name] : event.target.value
        })
    }

    const renderButtonTitle = (buttonText) => {
        return (
            formData.isLoading?
            <Spinner as="span" animation="border" size="sm" role="status"
            aria-hidden="true"/> : buttonText
        )
    }

    const handleResetClick = () => {
        setFormData({...initialState});
        setLabels([]);
    }

    const handleListClick = () => {
        if(!formData.label) {
            setFormData({
                ...formData,
                message: 'Invalid label, should not be empty'
            });
            return;
        } else if (formData.label === props.data.label) {
            setFormData({
                ...formData,
                message: 'Invalid label, should be differ than the main label'
            });
            return; 
        } else {
            setFormData({
                ...formData,
                message: '',
                isLoading: true,
            });
        }

        // Get Label Statistics
        LabelRequest.getLabelStatistics(formData.label, props.data.currency, 
            props.data.dateFrom, props.data.dateTo, 
            ' ', props.data.dateType, 
            props.data.label, [props.data.labelName], true)
        .then( (result) => {
            let details = [];
            if(result.detailsList.length > 0) 
                details = result.detailsList[0].details;
            const labels = details.map( d => {
                return {
                label: d.label,
                totalFormatted: d.totalFormatted
                }
            });
            setLabels(labels);
            setFormData({
                ...formData,
                message: '',
                isLoading: false
            });
        })
        .catch( err => {
            setFormData({
                ...formData,
                message: err.response.data,
                isLoading: false,
            })
        })
    }

    //sort transaction depends on date type
    let _transactions = [...props.transactions];
    if(props.data.dateType === 'VALUE'){
        _transactions.sort((a, b) => new Date(b.transactionValueDate) - new Date(a.transactionValueDate));
    }
    let transactionExpenseList = _transactions.map(t => {
        let amount = t.transactionAmountFormatted;
        if(t.transactionCRDR==="Debit") amount="-"+amount.trim();
        return { 
            date: (props.data.dateType === 'VALUE' ? 
                t.transactionValueDate : t.transactionPostingDate),
            amount: amount,
            currency: t.accountCurrency,
            description: t.transactionNarrative,
            Id: "t_"+t.transactionId
        }
    });
    
    props.expenseDetails.forEach(e => {
        //const index = transactionExpenseList.findIndex(item => item.date < e.expenseDate);
        let amount = e.expenseAmountFormatted;
        if(!e.expenseAdjusment) {
            if(amount.includes('-')) amount = amount.replace('-',' ');
            else amount="-"+amount.trim();
        }
        // transactionExpenseList.splice(index, 0, {
        //     date: e.expenseDate,
        //     amount: amount,
        //     currency: e.expenseCurrency,
        //     description: e.expenseDescription,
        //     Id: "e_"+e.expenseDetailId
        // });
        transactionExpenseList.push({
            date: e.expenseDate,
            amount: amount,
            currency: e.expenseCurrency,
            description: e.expenseDescription,
            Id: "e_"+e.expenseDetailId
        });

        transactionExpenseList.sort((a, b) => new Date(b.date) - new Date(a.date));
    });

    const getCellColor = (amount) => {
        if(amount.includes('-')) return {color:'#ff0000'};
    }

    return (
        <>
        {
            props.data && props.data.showChildLabel &&
            <FormContainer>
                <Form>
                    <Row>
                        <Col xs={4}>
                            <Form.Control as="select" size="sm" name="label" 
                                onChange={handleChange}
                                value={formData.label}>
                                <option value=''>Label</option>
                                <LabelDropDown />
                            </Form.Control> 
                        </Col>
                        <Col>
                            <SplitButton id="dropdown-split-variants-primary" 
                            size="sm" variant="primary" 
                            disabled={formData.isLoading} 
                            title={renderButtonTitle("List")} 
                            onClick={handleListClick}>
                                <Dropdown.Item onClick={handleResetClick}>
                                    {renderButtonTitle("Reset")}
                                </Dropdown.Item>
                            </SplitButton>
                        </Col>
                    </Row>
                    <Row>
                        <Col>
                            <Form.Text className='text-danger'>{formData.message}</Form.Text>
                        </Col>
                    </Row> 
                </Form>    
            </FormContainer>
        }
        {
            Array.isArray(labels) && labels.length > 0 && <FormContainer>
                {
                    labels.map(l => {
                        return (
                            <React.Fragment key={l.label}>
                            <Button key={l.label} variant="outline-info" size="md">
                                {l.label}  
                                {' '}
                                <Badge pill variant="success">
                                    {l.totalFormatted}
                                </Badge>
                            </Button>{' '}
                            </React.Fragment>
                        )
                    })
                }
            </FormContainer>
        }
        <Table hover bordered size="sm" responsive="sm">
            <thead>
                <tr>
                <th>#</th>
                <th>Date</th>
                <th>Amount</th>
                <th>Currency</th>
                <th>Narrative/Description</th>
                <th>Id</th>
                </tr>
            </thead>
            <tbody>
            {
                transactionExpenseList && transactionExpenseList.map( (item, index) => {
                    return (
                        <tr key={index}>
                            <td>{index+1}</td>
                            <td>{moment(item.date).format('DD/MM/YYYY')}</td>
                            <td className="text-right" style={getCellColor(item.amount)}>
                                {item.amount}
                            </td>
                            <td>{item.currency}</td>
                            <td>
                                <OverlayTrigger placement="right"
                                delay={{ show: 250, hide: 400 }} overlay={(
                                    <Tooltip>{item.description}</Tooltip>
                                )}>
                                    <span className="textEllipsis">
                                        {item.description}
                                    </span>
                                </OverlayTrigger>
                            </td>
                            <td>{item.Id}</td>
                        </tr>
                    )
                })
            }    
            </tbody>
        </Table>
        </>
    )
}

export default TransactionExpenseTable;