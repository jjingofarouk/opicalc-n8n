import {
  NodeConnectionTypes, NodeApiError, NodeOperationError,
  type IExecuteFunctions, type INodeExecutionData, type INodeType, type INodeTypeDescription,
  type IHttpRequestOptions, type JsonObject,
} from 'n8n-workflow';

export class OpiCalc implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'OpiCalc',
    name: 'opiCalc',
    icon: { light: 'file:opicalc.svg', dark: 'file:opicalc.svg' },
    usableAsTool: true,
    group: ['transform'],
    version: 1,
    subtitle: '={{$parameter["operation"]}}',
    description: 'Access structured clinical reference data and supported calculations',
    defaults: { name: 'OpiCalc' },
    inputs: [NodeConnectionTypes.Main],
    outputs: [NodeConnectionTypes.Main],
    credentials: [{ name: 'opiCalcApi', required: true }],
    properties: [
      {
        displayName: 'Operation', name: 'operation', type: 'options', noDataExpression: true,
        options: [
          { name: 'Check Drug Interaction', value: 'checkInteraction', action: 'Look up a drug interaction' },
          { name: 'Compute Calculator', value: 'computeCalculator', action: 'Compute a supported calculator' },
          { name: 'Convert Lab Value', value: 'convertLab', action: 'Convert a laboratory value' },
          { name: 'Search Drugs', value: 'searchDrugs', action: 'Search structured drug data' },
        ],
        default: 'searchDrugs',
      },
      {
        displayName: 'Drug Name', name: 'query', type: 'string', default: '', required: true,
        displayOptions: { show: { operation: ['searchDrugs'] } },
      },
      {
        displayName: 'Limit', name: 'limit', type: 'number', default: 50,
        description: 'Max number of results to return',
        typeOptions: { minValue: 1, maxValue: 50 },
        displayOptions: { show: { operation: ['searchDrugs'] } },
      },
      ...(['drug1', 'drug2'] as const).map((name, index) => ({
        displayName: index === 0 ? 'First Drug' : 'Second Drug', name, type: 'string' as const,
        default: '', required: true, displayOptions: { show: { operation: ['checkInteraction'] } },
      })),
      {
        displayName: 'Analyte', name: 'analyte', type: 'string', default: '', required: true,
        displayOptions: { show: { operation: ['convertLab'] } },
      },
      {
        displayName: 'Value', name: 'value', type: 'number', default: 0, required: true,
        displayOptions: { show: { operation: ['convertLab'] } },
      },
      ...(['from', 'to'] as const).map((name) => ({
        displayName: name === 'from' ? 'Source Unit' : 'Destination Unit', name, type: 'string' as const,
        default: '', required: true, displayOptions: { show: { operation: ['convertLab'] } },
      })),
      {
        displayName: 'Calculator ID', name: 'calculator', type: 'string', default: '', required: true,
        displayOptions: { show: { operation: ['computeCalculator'] } },
        description: 'Calculator ID from the OpiCalc API documentation',
      },
      {
        displayName: 'Inputs', name: 'inputs', type: 'json', default: '{}', required: true,
        displayOptions: { show: { operation: ['computeCalculator'] } },
        description: 'JSON object matching the calculator input schema',
      },
    ],
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const items = this.getInputData();
    const output: INodeExecutionData[] = [];
    for (let i = 0; i < items.length; i++) {
      try {
        const operation = this.getNodeParameter('operation', i) as string;
        const parameter = (name: string) => this.getNodeParameter(name, i);
        const options: IHttpRequestOptions = {
          baseURL: 'https://www.opicalc.com/api/v1', method: 'GET', url: '', json: true,
        };
        if (operation === 'searchDrugs') {
          options.url = '/drugs/search';
          options.qs = { q: parameter('query'), limit: parameter('limit') };
        } else if (operation === 'checkInteraction') {
          options.url = '/drugs/interactions';
          options.qs = { drug1: parameter('drug1'), drug2: parameter('drug2') };
        } else if (operation === 'convertLab') {
          options.url = '/labs/convert';
          options.qs = { analyte: parameter('analyte'), value: parameter('value'), from: parameter('from'), to: parameter('to') };
        } else if (operation === 'computeCalculator') {
          let inputs = parameter('inputs');
          if (typeof inputs === 'string') {
            try { inputs = JSON.parse(inputs); } catch { throw new NodeOperationError(this.getNode(), 'Inputs must be valid JSON', { itemIndex: i }); }
          }
          if (!inputs || typeof inputs !== 'object' || Array.isArray(inputs)) {
            throw new NodeOperationError(this.getNode(), 'Inputs must be a JSON object', { itemIndex: i });
          }
          options.method = 'POST';
          options.url = '/calculators/compute';
          options.body = { calculator: parameter('calculator'), inputs };
        } else {
          throw new NodeOperationError(this.getNode(), 'Unknown operation', { itemIndex: i });
        }
        const result = await this.helpers.httpRequestWithAuthentication.call(this, 'opiCalcApi', options);
        const records = Array.isArray(result) ? result : [result];
        for (const record of records) output.push({ json: record as JsonObject, pairedItem: { item: i } });
      } catch (error) {
        if (this.continueOnFail()) {
          output.push({ json: { error: error instanceof Error ? error.message : String(error) }, pairedItem: { item: i } });
          continue;
        }
        if (error instanceof NodeOperationError) throw new NodeOperationError(this.getNode(), error.message, { itemIndex: i });
        throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
      }
    }
    return [output];
  }
}
