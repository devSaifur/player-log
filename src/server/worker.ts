import { handleRequest } from 'virtual:solid-ssr-handler';

export { handleRequest };

export default {
  async fetch(
    request: Request,
    env: CloudflareEnv,
    ctx: ExecutionContext,
  ): Promise<Response> {
    return handleRequest(request, {
      event: {
        nativeEvent: request,
        cloudflare: { env, ctx },
      },
    });
  },
};
