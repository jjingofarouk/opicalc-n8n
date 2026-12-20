# OpiCalc for n8n

An n8n community node for accessing structured clinical reference data through the OpiCalc API.

## Operations

- Search drugs by name with a configurable result limit.
- Look up a recorded interaction between two drugs.
- Search clinical guidelines by query and country.
- Compute supported calculators using their documented input schemas.
- Compute laboratory statistics and measurement-based imaging calculations by test ID.

An absent interaction match does not establish safety. Verify clinical outputs independently before patient care. Keep patient identifiers out of requests.

## Setup

Get a key from the [OpiCalc developer sandbox](https://www.opicalc.com/developers/sandbox?utm_source=github&utm_medium=developer_referral&utm_campaign=n8n_node#dashboard). Add the OpiCalc node and create an OpiCalc API credential. The credential test calls the API usage endpoint. Features and quotas depend on your API plan.

For self-hosted n8n, install `n8n-nodes-opicalc` in the community nodes directory and restart n8n. See the [npm package](https://www.npmjs.com/package/n8n-nodes-opicalc). You can also download the package from the [GitHub release](https://github.com/jjingofarouk/opicalc-n8n/releases/tag/v0.1.2), then install it in the n8n community nodes directory using `npm install /path/to/n8n-nodes-opicalc-0.1.2.tgz` and restart n8n. See the [n8n community node installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) for the directory and deployment-specific instructions.

For a local build, run `npm ci`, `npm run lint`, `npm run build` and `npm test` in this directory. Install the resulting package into a test n8n instance using n8n's documented local community-node procedure.

## Other integrations

For AI agents, see the [OpiCalc MCP server](https://github.com/jjingofarouk/opicalc-mcp) and [hosted connection guide](https://mcp.opicalc.com/). The hosted server uses an OpiCalc account and plan-specific API access.

## Example workflows

1. Connect a Manual Trigger to OpiCalc, select Drug and Search, and enter a drug name. Connect an Edit Fields node to select the fields needed by your workflow.
2. Select Guideline and Search, and enter a query and country. Inspect the output in the execution view.
3. For a calculation, select Calculation and the appropriate operation, then supply the documented ID and JSON input object. For example, Imaging accepts `ellipsoid-volume` with `{"lengthMm":30,"widthMm":20,"depthMm":15}`. See the [API reference](https://www.opicalc.com/api/v1/openapi.json) for available operations.

## Release and verification

The source is MIT licensed. Run the lint, build and test commands above before packaging with `npm pack`. GitHub release artifacts are provided for self-hosted evaluation. n8n verification is pending.

For official verification, submit the published package through the [n8n Creator Portal](https://creators.n8n.io/nodes) and select the official representative option. Use an `@opicalc.com` email and link the published node from OpiCalc documentation. Approval is determined by n8n.

## More integration examples

See the [OpiCalc API examples](https://github.com/jjingofarouk/opicalc-api-examples) for Postman, server-side agent tools, and laboratory and imaging requests.
