import { createApp } from "./app.js";
import { AzureOpenAIModel } from "./agent.js";

const { AZURE_OPENAI_ENDPOINT: endpoint, AZURE_OPENAI_DEPLOYMENT: dep, AZURE_OPENAI_KEY: key } = process.env;
const model = endpoint && dep && key ? new AzureOpenAIModel(endpoint, dep, key)
  : { complete: async () => { throw new Error("no model configured"); } };
createApp(model).listen(Number(process.env.PORT ?? 4000), () => console.log("PartnerHub API on :" + (process.env.PORT ?? 4000)));
