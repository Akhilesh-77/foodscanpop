const MODEL_NAME = 'gemini-4-hydrogen';

export async function GET(): Promise<Response> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const configured = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
  return Response.json({
    configured,
    provider: 'Gemini + Google Search Grounding',
    model: MODEL_NAME,
  });
}
