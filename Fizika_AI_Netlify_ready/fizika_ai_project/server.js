// FIZIKA AI — secure AI tutor proxy
// API key is read from the server environment and is never sent to the browser.
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT || 3000);
const API_KEY = process.env.OPENAI_API_KEY;
const MODEL = process.env.OPENAI_MODEL || "gpt-6.2-sol";
const ROOT = __dirname;

const server = http.createServer(async (req, res) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };
  if (req.method === "OPTIONS") {
    res.writeHead(204, headers); return res.end();
  }
  if (req.method === "POST" && req.url === "/api/physics-tutor") {
    let raw = "";
    req.on("data", chunk => { raw += chunk; if (raw.length > 100000) req.destroy(); });
    req.on("end", async () => {
      try {
        const body = JSON.parse(raw || "{}");
        const question = String(body.question || "").trim();
        if (!question) return sendJSON(res, 400, { error: "Сұрақ бос." }, headers);
        if (question.length > 6000) return sendJSON(res, 413, { error: "Сұрақ тым ұзын (6000 таңбаға дейін)." }, headers);
        if (!API_KEY) return sendJSON(res, 503, { error: "OPENAI_API_KEY серверде бапталмаған." }, headers);

        const history = Array.isArray(body.history) ? body.history.slice(-10) : [];
        const input = [
          ...history.filter(x => x && ["user","assistant"].includes(x.role)).map(x => ({
            role: x.role, content: String(x.content || "").slice(0, 4000)
          })),
          { role: "user", content: question }
        ];
        const ai = await fetch("https://api.openai.com/v1/responses", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${API_KEY}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            model: MODEL,
            instructions: `Сен қазақ және орыс тілдерінде жауап бере алатын тәжірибелі физика мұғалімісің. Пайдаланушы қандай физика сұрағын қойса да, мектеп және жоғары оқу орны деңгейіндегі физика тақырыптары бойынша көмектес: механика, молекулалық физика, термодинамика, электр және магнетизм, тербелістер мен толқындар, оптика, кванттық және атомдық физика, астрономия, өлшем бірліктері, зертханалық жұмыстар. Сұраққа тікелей жауап бер. Есептерді: Берілгені, Табу керек, Формула, Шешуі, Жауабы ретімен түсіндір. Өлшем бірліктерін тексер, қажет болса SI жүйесіне ауыстыр. Шарт жеткіліксіз болса, нақтылаушы сұрақ қой; жетіспейтін шамаларды ойдан шығарма. Қате тұжырымды сыпайы түзет. Физикадан тыс сұрақ болса, қысқа түрде физикаға қатысты көмектесе алатыныңды түсіндір. Оқушыға түсінікті, нақты, қауіпсіз жауап бер.`,
            input,
            max_output_tokens: 1200
          })
        });
        const data = await ai.json();
        if (!ai.ok) {
          const message = data?.error?.message || "AI қызметінен қате келді.";
          return sendJSON(res, ai.status, { error: message }, headers);
        }
        const answer = (data.output || [])
          .flatMap(item => item.content || [])
          .filter(part => part.type === "output_text")
          .map(part => part.text)
          .join("\n").trim();
        return sendJSON(res, 200, { answer }, headers);
      } catch (error) {
        return sendJSON(res, 500, { error: "Сервер қатесі: " + error.message }, headers);
      }
    });
    return;
  }

  // Serve project files
  const requested = req.url === "/" ? "/index.html" : decodeURIComponent(req.url.split("?")[0]);
  const filePath = path.resolve(ROOT, "." + requested);
  if (!filePath.startsWith(ROOT)) { res.writeHead(403); return res.end("Forbidden"); }
  fs.readFile(filePath, (err, content) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    const ext = path.extname(filePath);
    const types = { ".html":"text/html; charset=utf-8", ".css":"text/css", ".js":"text/javascript", ".json":"application/json", ".txt":"text/plain; charset=utf-8" };
    res.writeHead(200, { "Content-Type": types[ext] || "application/octet-stream" });
    res.end(content);
  });
});
function sendJSON(res, status, value, extra = {}) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...extra });
  res.end(JSON.stringify(value));
}
server.listen(PORT, () => console.log(`Fizika AI сервері: http://localhost:${PORT}`));
