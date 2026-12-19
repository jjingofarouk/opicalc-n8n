import type { IAuthenticateGeneric, ICredentialTestRequest, ICredentialType, INodeProperties } from 'n8n-workflow';

export class OpiCalcApi implements ICredentialType {
  icon = 'file:../nodes/OpiCalc/opicalc.svg' as const;
  name = 'opiCalcApi';
  displayName = 'OpiCalc API';
  documentationUrl = 'https://www.opicalc.com/developers';
  properties: INodeProperties[] = [
    {
      displayName: 'API Key',
      name: 'apiKey',
      type: 'string',
      typeOptions: { password: true },
      default: '',
      required: true,
    },
  ];
  authenticate: IAuthenticateGeneric = {
    type: 'generic',
    properties: { headers: { Authorization: '=Bearer {{$credentials.apiKey}}' } },
  };
  test: ICredentialTestRequest = {
    request: { baseURL: 'https://www.opicalc.com/api/v1', url: '/usage', method: 'GET' },
  };
}
