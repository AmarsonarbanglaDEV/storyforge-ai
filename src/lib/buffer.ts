export type BufferChannel = {
  id: string;
  name: string;
  service: string;
  type: string;
  isDisconnected: boolean;
  isQueuePaused: boolean;
  organizationId: string;
};

type GraphQLResponse<T> = { data?: T; errors?: { message?: string }[] };

export async function bufferGraphQL<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
  const apiKey = process.env.BUFFER_API_KEY;
  if (!apiKey) throw new Error("Buffer is not configured for the legacy Shotstack pipeline. Use the STORYFORGE Buffer settings for the current GitHub Actions publisher.");
  const response = await fetch("https://api.buffer.com", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
  });
  const payload = await response.json() as GraphQLResponse<T>;
  if (!response.ok) throw new Error("Buffer returned HTTP " + response.status + ".");
  if (payload.errors?.length) throw new Error(payload.errors.map((item) => item.message || "Buffer API error").join("; "));
  if (!payload.data) throw new Error("Buffer returned an empty response.");
  return payload.data;
}

export async function getBufferChannels(): Promise<BufferChannel[]> {
  const account = await bufferGraphQL<{ account: { organizations: { id: string; name: string }[] } }>(
    "query StoryforgeOrganizations { account { organizations { id name } } }",
  );
  const groups = await Promise.all(account.account.organizations.map(async (organization) => {
    const data = await bufferGraphQL<{ channels: BufferChannel[] }>(
      "query StoryforgeChannels($organizationId: OrganizationId!) { channels(input: { organizationId: $organizationId }) { id name service type isDisconnected isQueuePaused organizationId } }",
      { organizationId: organization.id },
    );
    return data.channels;
  }));
  return groups.flat();
}
