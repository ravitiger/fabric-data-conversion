export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { sql, source, target } = req.body || {};
  if (typeof sql !== 'string' || !sql.trim() || sql.length > 20000) return res.status(400).json({ error: 'Provide SQL text up to 20,000 characters.' });
  const key = process.env.GROQ_API_KEY;
  if (!key) return res.status(503).json({ error: 'AI conversion is not configured. Use the built-in rule-based demo conversion.' });
  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST', headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'llama-3.3-70b-versatile', temperature: 0.1, max_tokens: 1800,
        messages: [
          { role: 'system', content: 'You are a careful database migration engineer. Convert SQL from the specified source platform to the specified Microsoft Fabric target. Preserve business logic. Do not claim that syntax is guaranteed. Return ONLY valid JSON with keys convertedSql (string) and notes (array of concise strings). Flag uncertain or unsupported syntax explicitly. Never invent schemas or columns.' },
          { role: 'user', content: `Source platform: ${source}\nTarget: ${target}\nConvert this SQL:\n${sql}` }
        ] })
    });
    if (!response.ok) return res.status(502).json({ error: 'AI conversion service returned an error.' });
    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '';
    const clean = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    const parsed = JSON.parse(clean);
    if (typeof parsed.convertedSql !== 'string' || !Array.isArray(parsed.notes)) throw new Error('Invalid response');
    return res.status(200).json(parsed);
  } catch (e) {
    return res.status(500).json({ error: 'Could not complete AI conversion. Try again or use rule-based demo mode.' });
  }
}
