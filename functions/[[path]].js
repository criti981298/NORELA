import { handle } from '../server/app.js';
export async function onRequest(context) {
  return handle(context.request, context.env, () => context.next());
}
