import { NextRequest, NextResponse } from "next/server";
import { createRequire } from "node:module";
import { isAuthorized } from "@/lib/auth";

export const runtime = "nodejs";
export const maxDuration = 30;

const OWNER = "AmarsonarbanglaDEV";
const REPOSITORY = "storyforge-ai";
const GITHUB_API = "https://api.github.com";
type SodiumModule = {
  ready: Promise<unknown>;
  base64_variants: { ORIGINAL: number };
  from_base64: (value: string, variant: number) => Uint8Array;
  from_string: (value: string) => Uint8Array;
  to_base64: (value: Uint8Array, variant: number) => string;
  crypto_box_seal: (message: Uint8Array, publicKey: Uint8Array) => Uint8Array;
};
const require = createRequire(import.meta.url);
const sodiumModule = require("libsodium-wrappers") as SodiumModule;

const REQUIRED_SECRETS = [
  "BUFFER_API_KEY", "BUFFER_ORGANIZATION_ID", "BUFFER_CHANNEL_ID",
  "R2_ACCOUNT_ID", "R2_BUCKET_NAME", "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY", "R2_PUBLIC_BASE_URL",
];

type BufferOrganization = { id: string; name: string };
type BufferChannel = {
  id: string;
  name: string;
  service: string;
  type: string;
  isDisconnected: boolean;
  isQueuePaused: boolean;
  organizationId: string;
  organizationName?: string;
};
type BufferGraphQLResponse<T> = { data?: T; errors?: { message?: string }[] };

function githubHeaders(token: string) {
  return {
    Authorization: "Bearer " + token,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "Content-Type": "application/json",
  };
}

async function inspectBuffer(apiKey: string) {
  const call = async <T,>(query: string, variables?: Record<string, unknown>): Promise<T> => {
    const response = await fetch("https://api.buffer.com", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query, variables }),
      cache: "no-store",
    });
    const payload = await response.json() as BufferGraphQLResponse<T>;
    if (!response.ok) throw new Error("Buffer rejected the connection request (HTTP " + response.status + ").");
    if (payload.errors?.length) {
      throw new Error(payload.errors.map((item) => item.message || "Buffer API error").join("; "));
    }
    if (!payload.data) throw new Error("Buffer returned an empty response.");
    return payload.data;
  };

  const account = await call<{ account: { organizations: BufferOrganization[] } }>(
    "query StoryforgeOrganizations { account { organizations { id name } } }",
  );

  const channelGroups = await Promise.all(account.account.organizations.map(async (organization) => {
    const result = await call<{ channels: BufferChannel[] }>(
      "query StoryforgeChannels($organizationId: OrganizationId!) { channels(input: { organizationId: $organizationId }) { id name service type isDisconnected isQueuePaused organizationId } }",
      { organizationId: organization.id },
    );
    return result.channels.map((channel) => ({
      ...channel,
      organizationName: organization.name,
    }));
  }));

  return {
    organizations: account.account.organizations,
    channels: channelGroups.flat(),
  };
}

async function saveRepositorySecrets(token: string, values: Record<string, string>) {
  const headers = githubHeaders(token);
  const keyResponse = await fetch(
    GITHUB_API + "/repos/" + OWNER + "/" + REPOSITORY + "/actions/secrets/public-key",
    { headers, cache: "no-store" },
  );

  if (!keyResponse.ok) {
    throw new Error(
      "GitHub could not provide the repository secret-encryption key. Update GITHUB_WORKFLOW_TOKEN with repository Secrets: read and write permission.",
    );
  }

  const keyData = await keyResponse.json() as { key_id: string; key: string };
  await sodiumModule.ready;
  const publicKey = sodiumModule.from_base64(
    keyData.key,
    sodiumModule.base64_variants.ORIGINAL,
  );

  for (const [name, value] of Object.entries(values)) {
    const sealed = sodiumModule.crypto_box_seal(
      sodiumModule.from_string(value),
      publicKey,
    );
    const encryptedValue = sodiumModule.to_base64(
      sealed,
      sodiumModule.base64_variants.ORIGINAL,
    );
    const response = await fetch(
      GITHUB_API + "/repos/" + OWNER + "/" + REPOSITORY + "/actions/secrets/" + name,
      {
        method: "PUT",
        headers,
        body: JSON.stringify({
          encrypted_value: encryptedValue,
          key_id: keyData.key_id,
        }),
        cache: "no-store",
      },
    );
    if (!response.ok) {
      throw new Error(
        "GitHub could not save " + name + ". Check the token's repository Secrets: write permission.",
      );
    }
  }
}

async function deleteRepositorySecrets(token: string) {
  const headers = githubHeaders(token);
  for (const name of REQUIRED_SECRETS) {
    const response = await fetch(
      GITHUB_API + "/repos/" + OWNER + "/" + REPOSITORY + "/actions/secrets/" + name,
      { method: "DELETE", headers, cache: "no-store" },
    );
    if (!response.ok && response.status !== 404) {
      throw new Error("GitHub could not remove the saved Buffer connection. Check Secrets: write permission.");
    }
  }
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Sign in to STORYFORGE first." }, { status: 401 });
  }

  const githubToken = process.env.GITHUB_WORKFLOW_TOKEN;
  if (!githubToken) {
    return NextResponse.json({
      error: "Add GITHUB_WORKFLOW_TOKEN to Vercel. It needs Actions: read/write, Contents: read, Variables: read, and Secrets: read/write for this repository.",
    }, { status: 503 });
  }

  let body: {
    action?: string;
    apiKey?: string;
    organizationId?: string;
    channelId?: string;
    r2AccountId?: string;
    r2BucketName?: string;
    r2AccessKeyId?: string;
    r2SecretAccessKey?: string;
    r2PublicBaseUrl?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (body.action === "disconnect") {
    try {
      await deleteRepositorySecrets(githubToken);
      return NextResponse.json({ ok: true, connected: false });
    } catch (error) {
      return NextResponse.json({
        error: error instanceof Error ? error.message : "Could not disconnect Buffer.",
      }, { status: 502 });
    }
  }

  if (body.action === "connect-storage") {
    const accountId = (body.r2AccountId || "").trim();
    const bucketName = (body.r2BucketName || "").trim();
    const accessKeyId = (body.r2AccessKeyId || "").trim();
    const secretAccessKey = (body.r2SecretAccessKey || "").trim();
    const publicBaseUrl = (body.r2PublicBaseUrl || "").trim().replace(/\/+$/, "");
    let publicUrl: URL;
    try {
      publicUrl = new URL(publicBaseUrl);
    } catch {
      return NextResponse.json({ error: "Enter a valid public HTTPS URL for your R2 bucket (custom domain or r2.dev URL)." }, { status: 400 });
    }
    if (!/^[a-f0-9]{32}$/i.test(accountId)) {
      return NextResponse.json({ error: "Cloudflare Account ID must be 32 hexadecimal characters." }, { status: 400 });
    }
    if (!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucketName)) {
      return NextResponse.json({ error: "Enter a valid Cloudflare R2 bucket name (3–63 lowercase letters, numbers or hyphens)." }, { status: 400 });
    }
    if (accessKeyId.length < 8 || accessKeyId.length > 256 || secretAccessKey.length < 16 || secretAccessKey.length > 512) {
      return NextResponse.json({ error: "Check your R2 Access Key ID and Secret Access Key." }, { status: 400 });
    }
    if (publicUrl.protocol !== "https:" || publicUrl.username || publicUrl.password || publicUrl.search || publicUrl.hash) {
      return NextResponse.json({ error: "The R2 public base URL must use HTTPS and cannot contain credentials, query strings or fragments." }, { status: 400 });
    }
    try {
      await saveRepositorySecrets(githubToken, {
        R2_ACCOUNT_ID: accountId,
        R2_BUCKET_NAME: bucketName,
        R2_ACCESS_KEY_ID: accessKeyId,
        R2_SECRET_ACCESS_KEY: secretAccessKey,
        R2_PUBLIC_BASE_URL: publicUrl.toString().replace(/\/+$/, ""),
      });
      return NextResponse.json({ ok: true, connected: true });
    } catch (error) {
      return NextResponse.json({
        error: error instanceof Error ? error.message : "Could not save the R2 storage connection.",
      }, { status: 502 });
    }
  }

  const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
  if (apiKey.length < 12 || apiKey.length > 2000 || /[\r\n]/.test(apiKey)) {
    return NextResponse.json({ error: "Enter a valid Buffer API key." }, { status: 400 });
  }

  try {
    const account = await inspectBuffer(apiKey);

    if (body.action === "inspect") {
      return NextResponse.json({
        ok: true,
        organizations: account.organizations,
        channels: account.channels,
      });
    }

    if (body.action !== "connect") {
      return NextResponse.json({ error: "Choose an available Buffer connection action." }, { status: 400 });
    }

    const selectedChannel = account.channels.find(
      (channel) =>
        channel.id === body.channelId &&
        channel.organizationId === body.organizationId &&
        channel.service.toLowerCase() === "youtube",
    );

    if (!selectedChannel) {
      return NextResponse.json({
        error: "Choose a YouTube channel returned by the Buffer account check.",
      }, { status: 400 });
    }
    if (selectedChannel.isDisconnected) {
      return NextResponse.json({
        error: "Reconnect this YouTube channel in Buffer before saving the connection.",
      }, { status: 409 });
    }

    await saveRepositorySecrets(githubToken, {
      BUFFER_ORGANIZATION_ID: selectedChannel.organizationId,
      BUFFER_CHANNEL_ID: selectedChannel.id,
      BUFFER_API_KEY: apiKey,
    });

    return NextResponse.json({
      ok: true,
      connected: true,
      channel: selectedChannel.name,
      organization: selectedChannel.organizationName,
    });
  } catch (error) {
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Could not connect to Buffer.",
    }, { status: 502 });
  }
}
