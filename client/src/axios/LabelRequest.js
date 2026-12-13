import axios from 'axios';

class LabelRequest {
    static async getLabels(labelNumber, labelCurrency, isGenerate) {
        const response = await axios.get('/api/labels', {
        params: {
            labelNumber,
            labelCurrency,
            isGenerate
        }
        });
        return response.data;
    }

    static async getLabelStatistics(label, currency, 
        dateFrom, dateTo, mode, dateType, 
        labelCondition, labelValues, allowEmpty) {
        const response = await axios.get('/api/labels/labelstatistics', {
        params: {
            label,
            currency,
            dateFrom,
            dateTo,
            mode,
            dateType,
            labelCondition,
            labelValues, 
            allowEmpty
        }
        });
        return response.data;
    }
}

export default LabelRequest;