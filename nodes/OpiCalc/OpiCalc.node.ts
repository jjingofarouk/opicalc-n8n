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
        displayName: 'Resource', name: 'resource', type: 'options', noDataExpression: true,
        options: [
          { name: 'Calculation', value: 'calculations' },
          { name: 'Drug', value: 'drugs' },
          { name: 'Guideline', value: 'guidelines' },
        ],
        default: 'drugs',
      },
      {
        displayName: 'Operation', name: 'operation', type: 'options', noDataExpression: true,
        displayOptions: { show: { resource: ['calculations'] } },
        options: [
          { name: 'Clinical Calculator', value: 'computeCalculator', action: 'Compute a clinical calculator' },
          { name: 'Imaging', value: 'computeImaging', action: 'Compute an imaging measurement' },
          { name: 'Laboratory', value: 'computeLaboratory', action: 'Compute a laboratory statistic' },
        ],
        default: 'computeCalculator',
      },
      {
        displayName: 'Operation', name: 'operation', type: 'options', noDataExpression: true,
        displayOptions: { show: { resource: ['drugs'] } },
        options: [
          { name: 'Check Interaction', value: 'checkInteraction', action: 'Look up a drug interaction' },
          { name: 'Search', value: 'searchDrugs', action: 'Search structured drug data' },
        ],
        default: 'searchDrugs',
      },
      {
        displayName: 'Operation', name: 'operation', type: 'options', noDataExpression: true,
        displayOptions: { show: { resource: ['guidelines'] } },
        options: [
          { name: 'Search', value: 'searchGuidelines', action: 'Search clinical guidelines' },
        ],
        default: 'searchGuidelines',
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
        displayName: 'Filters', name: 'filters', type: 'collection', default: {},
        displayOptions: { show: { operation: ['searchGuidelines'] } },
        options: [
          { displayName: 'Query', name: 'query', type: 'string', default: '' },
          { displayName: 'Country', name: 'country', type: 'string', default: '' },
        ],
      },
      {
        displayName: 'Calculator ID', name: 'calculator', type: 'string', default: '', required: true,
        displayOptions: { show: { operation: ['computeCalculator'] } },
        description: 'Calculator ID from the OpiCalc API documentation',
      },
      {
        displayName: 'Test ID', name: 'testId', type: 'string', default: '', required: true,
        displayOptions: { show: { operation: ['computeLaboratory', 'computeImaging'] } },
        description: 'Laboratory or imaging calculation ID from the OpiCalc API reference',
      },
      {
        displayName: 'Inputs', name: 'inputs', type: 'json', default: '{}', required: true,
        displayOptions: { show: { operation: ['computeCalculator', 'computeLaboratory', 'computeImaging'] } },
        description: 'JSON object matching the calculation input schema',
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
        } else if (operation === 'searchGuidelines') {
          options.url = '/guidelines';
          const filters = parameter('filters') as Record<string, string>;
          options.qs = { ...(filters.query ? {q: filters.query} : {}), ...(filters.country ? {country: filters.country} : {}) };
        } else if (['computeCalculator', 'computeLaboratory', 'computeImaging'].includes(operation)) {
          let inputs = parameter('inputs');
          if (typeof inputs === 'string') {
            try { inputs = JSON.parse(inputs); } catch { throw new NodeOperationError(this.getNode(), 'Inputs must be valid JSON', { itemIndex: i }); }
          }
          if (!inputs || typeof inputs !== 'object' || Array.isArray(inputs)) {
            throw new NodeOperationError(this.getNode(), 'Inputs must be a JSON object', { itemIndex: i });
          }
          options.method = 'POST';
          if (operation === 'computeCalculator') {
            options.url = '/calculators/compute';
            options.body = { calculator: parameter('calculator'), inputs };
          } else {
            const id = parameter('testId');
            if (typeof id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
              throw new NodeOperationError(this.getNode(), 'Test ID must be a lowercase calculation ID', { itemIndex: i });
            }
            options.url = '/' + (operation === 'computeLaboratory' ? 'lab' : 'imaging') + '/' + id;
            options.body = inputs;
          }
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
