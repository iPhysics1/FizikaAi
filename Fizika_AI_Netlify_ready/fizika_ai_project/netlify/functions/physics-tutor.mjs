// Netlify Function: secure Fizika AI tutor proxy.
// The API key is read only on the server and is never exposed to the browser.
export default async (request) => {
  const headers = { "Content-Type": "application/json; charset=utf-8" };
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "POST сұранысы қажет." }), { status: 405, headers });
  }

  try {
    const apiKey = process.env.OPENAI_API_KEY;
    const model = process.env.OPENAI_MODEL || "gpt-6.2-sol";
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "OPENAI_API_KEY Netlify Environment Variables бөлімінде бапталмаған." }), { status: 503, headers });
    }

    const body = await request.json();
    const question = String(body.question || "").trim();
    if (!question) return new Response(JSON.stringify({ error: "Сұрақ бос." }), { status: 400, headers });
    if (question.length > 6000) return new Response(JSON.stringify({ error: "Сұрақ тым ұзын (6000 таңбаға дейін)." }), { status: 413, headers });

    const history = Array.isArray(body.history) ? body.history.slice(-10) : [];
    const input = [
      ...history.filter(x => x && ["user", "assistant"].includes(x.role)).map(x => ({
        role: x.role,
        content: String(x.content || "").slice(0, 4000)
      })),
      { role: "user", content: question }
    ];

    const ai = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        instructions: `Сен қазақ және орыс тілдерінде жауап бере алатын тәжірибелі физика мұғалімісің. Пайдаланушы қандай физика сұрағын қойса да, мектеп және жоғары оқу орны деңгейіндегі физика тақырыптары бойынша көмектес: механика, молекулалық физика, термодинамика, электр және магнетизм, тербелістер мен толқындар, оптика, кванттық және атомдық физика, астрономия, өлшем бірліктері, зертханалық жұмыстар. Сұраққа тікелей жауап бер. Есептерді: Берілгені, Табу керек, Формула, Шешуі, Жауабы ретімен түсіндір. Өлшем бірліктерін тексер, қажет болса SI жүйесіне ауыстыр. Шарт жеткіліксіз болса, нақтылаушы сұрақ қой; жетіспейтін шамаларды ойдан шығарма. Қате тұжырымды сыпайы түзет. Физикадан тыс сұрақ болса, қысқа түрде физикаға қатысты көмектесе алатыныңды түсіндір. Оқушыға түсінікті, нақты, қауіпсіз жауап бер.`,
        input,
        max_output_tokens: 1200
      })
    });

    console.log("OpenAI status:", ai.status);
console.log("OpenAI response:", JSON.stringify(data));
    const data = await ai.json();
    if (!ai.ok) {
      const message = data?.error?.message || "AI қызметінен қате келді.";
      return new Response(JSON.stringify({ error: message }), { status: ai.status, headers });
    }
    const answer = (data.output || [])
      .flatMap(item => item.content || [])
      .filter(part => part.type === "output_text")
      .map(part => part.text)
      .join("\n").trim();

    return new Response(JSON.stringify({ answer }), { status: 200, headers });
  } catch (error) {
    return new Response(JSON.stringify({ error: "Сервер қатесі: " + error.message }), { status: 500, headers });
  }
};
