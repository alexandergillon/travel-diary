import Cloudflare from 'cloudflare';

type ServiceTokenCreateResponse = Cloudflare.ZeroTrust.Access.ServiceTokens.ServiceTokenCreateResponse;

// TODO: log token name?

/**
 * Gets the access token name for the current user
 * @param env - Environment variables
 * @param ctx - Execution context
 * @returns Access token name, or undefined if an error occurred
 */
async function getAccessTokenName (env: Env, ctx: ExecutionContext): Promise<string | undefined> {
  const identity = await ctx.access?.getIdentity()

  if (identity) {
    const userUuid = identity.user_uuid
    if (!userUuid) {
      console.error('User UUID is missing', identity)
      return undefined
    }
    return `auth-${userUuid}`
  } else if (env.IS_SANDBOX === 'true') {
    return 'auth-sandbox-user'
  } else {
    console.error('No identity found')
    return undefined
  }
}

/**
 * Creates a Cloudflare client
 * @param apiToken - Cloudflare API token
 * @returns Cloudflare client
 */
function createClient (apiToken: string): Cloudflare {
  return new Cloudflare({ apiToken });
}

/**
 * Gets any existing service tokens by name.
 * @param accountId - Cloudflare account ID
 * @param client - Cloudflare client
 * @param tokenName - Token name
 * @returns Token IDs. Null if none exists, or undefined on error.
 */
async function getExistingTokens (accountId: string, client: Cloudflare, tokenName: string): Promise<string[] | null | undefined> {
  try {
    const tokens = await client.zeroTrust.access.serviceTokens.list({
      account_id: accountId,
      name: tokenName,
    })

    const result = tokens.result
    if (result && result.length > 0) {
      const ids = result.filter(token => !!token.id).map(token => token.id as string)
      if (ids.length !== result.length) {
        throw new Error('Token ID is missing for some access token')
      } else {
        return ids
      }
    } else {
      return null
    }
  } catch (error) {
    console.error(`Failed to get existing tokens for ${tokenName}`, error)
    return undefined
  }
}

/**
 * Deletes a service token.
 * @param accountId - Cloudflare account ID
 * @param client - Cloudflare client
 * @param tokenId - Token ID
 * @returns Whether the token was successfully deleted
 */
async function deleteServiceToken (accountId: string, client: Cloudflare, tokenId: string): Promise<boolean> {
  try {
    await client.zeroTrust.access.serviceTokens.delete(tokenId, {
      account_id: accountId,
    })
    return true
  } catch (error) {
    console.error(`Failed to delete service token ${tokenId}`, error)
    return false
  }
}

/**
 * Creates a new service token.
 * @param accountId - Cloudflare account ID
 * @param client - Cloudflare client
 * @param tokenName - Token name
 * @returns Created token, or undefined on error
 */
async function createServiceToken (accountId: string, client: Cloudflare, tokenName: string): Promise<ServiceTokenCreateResponse | undefined> {
  try {
    return await client.zeroTrust.access.serviceTokens.create({
      name: tokenName,
      account_id: accountId,
      duration: '24h',
    })
  } catch (error) {
    console.error(`Failed to create service token ${tokenName}`, error)
    return undefined
  }
}

export default {
	async fetch(request, env, ctx): Promise<Response> {
    const apiToken = env.CLOUDFLARE_API_TOKEN
    if (!apiToken) {
      console.error('CLOUDFLARE_API_TOKEN is not set')
      return new Response('Internal Server Error', { status: 500 })
    }

    const accountId = env.CLOUDFLARE_ACCOUNT_ID
    if (!accountId) {
      console.error('CLOUDFLARE_ACCOUNT_ID is not set')
      return new Response('Internal Server Error', { status: 500 })
    }

    const tokenName = await getAccessTokenName(env, ctx)
    if (!tokenName) return new Response('Unauthorized', { status: 401 })

		const client = createClient(apiToken)
    if (!client) return new Response('Internal Server Error', { status: 500 })

    const existingTokens = await getExistingTokens(accountId, client, tokenName)
    if (existingTokens === undefined) return new Response('Internal Server Error', { status: 500 })

    if (existingTokens) {
      console.log('Found existing tokens')
      for (const tokenId of existingTokens) {
        const deleted = await deleteServiceToken(accountId, client, tokenId)
        console.log('Deleted existing token', deleted)
        if (!deleted) return new Response('Internal Server Error', { status: 500 })
      }
    }

    console.log('Creating a new token')
    const newToken = await createServiceToken(accountId, client, tokenName)
    return new Response(JSON.stringify(newToken))
	},
} satisfies ExportedHandler<Env>;
