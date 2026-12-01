import { models, resolveModel } from "@/lib/rusapix";
import { h } from "@/lib/handler";
export const GET = h(async () => ({ current: await resolveModel(), models: await models() }));
