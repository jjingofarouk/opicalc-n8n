const test = require('node:test');
const assert = require('node:assert/strict');
const { OpiCalc } = require('../dist/nodes/OpiCalc/OpiCalc.node.js');
const { OpiCalcApi } = require('../dist/credentials/OpiCalcApi.credentials.js');

const node = new OpiCalc();
function context(parameters, request, continueOnFail = false) {
  return {
    getInputData: () => parameters.map(() => ({ json: {} })),
    getNodeParameter: (name, index) => parameters[index][name],
    getNode: () => ({ name: 'OpiCalc', type: 'opiCalc', typeVersion: 1, position: [0, 0], parameters: {}, id: 'test' }),
    continueOnFail: () => continueOnFail,
    helpers: { httpRequestWithAuthentication: request },
  };
}
test('credentials use bearer authentication and a free usage endpoint', () => {
  const credentials = new OpiCalcApi();
  assert.equal(credentials.name, 'opiCalcApi');
  assert.match(credentials.authenticate.properties.headers.Authorization, /Bearer/);
  assert.equal(credentials.test.request.url, '/usage');
});
test('all operations send the expected authenticated request and preserve item pairing', async () => {
  const calls = [];
  const parameters = [
    { operation: 'searchDrugs', query: 'aspirin', limit: 10 },
    { operation: 'checkInteraction', drug1: 'aspirin', drug2: 'warfarin' },
    { operation: 'convertLab', analyte: 'glucose', value: 90, from: 'mg/dL', to: 'mmol/L' },
    { operation: 'computeCalculator', calculator: 'example', inputs: '{"value":1}' },
  ];
  const result = await node.execute.call(context(parameters, async (credential, options) => {
    calls.push({ credential, options }); return { ok: true };
  }));
  assert.deepEqual(calls.map(c => c.options.url), ['/drugs/search', '/drugs/interactions', '/labs/convert', '/calculators/compute']);
  assert.ok(calls.every(c => c.credential === 'opiCalcApi'));
  assert.deepEqual(calls[3].options.body, { calculator: 'example', inputs: { value: 1 } });
  assert.equal(calls[3].options.method, 'POST');
  assert.deepEqual(result[0].map(item => item.pairedItem.item), [0, 1, 2, 3]);
});
test('invalid JSON can be returned as an item error', async () => {
  const result = await node.execute.call(context(
    [{ operation: 'computeCalculator', calculator: 'example', inputs: '{' }],
    async () => { throw new Error('Unexpected request'); }, true,
  ));
  assert.match(result[0][0].json.error, /valid JSON/);
});
