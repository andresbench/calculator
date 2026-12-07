# Use Andre's Bench from your AI assistant

[Русская версия](agents.ru.md)

The rotation track is the hardest part of Andre's Bench to learn. If you
would rather say what your team does in words, let your AI assistant do the
typing. It writes the rotation, runs it through the same damage engine as
the site, tells you what is wrong with it, and gives you a link that opens
the result on the track.

> **Alpha.** The connector is new. If it gives a wrong answer or breaks,
> [open an issue](https://github.com/andresbench/calculator/issues).

## What you get

* **A rotation from your words.** "Lifeng battle skill, Endmin basic chain
  into the final strike, Chen combo." The assistant turns it into the
  [`.rot` notation](guide.md#the-rot-notation). It knows operator names in
  English and Russian.
* **A check in the engine.** A combo without its trigger, SP or ultimate
  energy running short, a combo on cooldown or pressed after its window
  closed: the assistant sees the same problems the track's **Health of the
  model** shows. It fixes the rotation, or tells you which step you did not
  say out loud.
* **Numbers.** Duration, damage, DPS, each operator's share, the waits, and
  the **not counted** list.
* **A link** that opens the rotation on the track as a draft.
* **Your builds.** Give it your Enka UID and it plays the operators on your
  showcase with their real builds. Without one it uses starter builds, and
  says so.

There are two ways to do this:

* **With a connector.** The assistant calls the engine itself, so the
  numbers are the engine's. It takes a few minutes to set up. This is the
  one to use.
* **Without one.** You paste a short prompt (below) into any chat. The
  assistant writes the rotation and the link, but it cannot run the engine:
  you open the link and read the numbers on the site.

## Connect it

The server is at:

```
https://mcp.andresbench.moe/mcp
```

It needs no account and no key. When a client asks how to sign in, choose
**No sign-in** (**No authentication**). Menus change from version to
version. These steps were checked against the vendors' help pages in
December 2026; if a name differs, look for "custom connector" or "custom
MCP server".

### Claude (claude.ai and Claude Desktop)

1. Open **Customize → Connectors** (older versions: **Settings →
   Connectors**).
2. Click **+ Add**, then **Add custom connector**.
3. Paste the URL above and click **Continue**. Check the name; "Andre's
   Bench" is a good one.
4. For **Sign-in method** choose **No sign-in**, then click **Add**.
5. Start a new chat and ask for a rotation. If Claude does not use the
   connector, switch it on in the chat's connectors list.

Custom connectors are on Free (one connector), Pro, Max, Team and Enterprise
plans. On Team and Enterprise an organization owner adds the connector
under **Organization settings → Connectors**, and each member then connects
it under **Customize → Connectors**. An admin can switch custom connectors
off.

### ChatGPT

OpenAI's help page says custom MCP servers are set up on the ChatGPT
website, not in the mobile apps. As we read it:

* **Business, Enterprise and Edu:** supported. On Business only an admin or
  owner can add the server; on Enterprise and Edu admins and owners can, and
  can let selected members.
* **Pro:** supported for tools that only read. All five tools of this
  server are read-only.
* **Free, Go and Plus:** the help page does not list them. We have not
  tested them. If **Add custom MCP server** is missing for you, use the
  prompt further down.

Steps:

1. Open **Plugins** (chatgpt.com/plugins), click **+**, then **Add custom
   MCP server**.
2. Give it a name, such as "Andre's Bench". Under **Connection** paste the
   URL above.
3. For authentication choose **No authentication**.
4. Read the warning, tick **I understand and want to continue**, and click
   **Create as a plugin**.
5. Install the plugin. In a chat, type `@` and pick it, then ask for your
   rotation.

Older versions of ChatGPT asked you to turn on **Developer mode** first
(**Settings → Connectors → Advanced**). Current ones say it is not needed.

### Other chats: Gemini, DeepSeek and the rest

Most chat services outside Claude and ChatGPT either have no place for a
connector or put it behind a country or a plan. For them the prompt in the
next section is the way in: it works in any chat. What we found, service by
service:

* **Gemini app (gemini.google.com).** It has custom apps, which take a
  server URL, but with limits. Google's
  [help page](https://support.google.com/gemini/answer/17209137) says you
  must be 18 or over and in the US, signed in with a personal Google Account
  (not a work or school one), with History on, and that custom apps work in
  English only. Google's pages also tie them to Gemini Spark; we could not
  confirm who has it. If all of that is you: open gemini.google.com in a
  browser, go to **Settings → Connected Apps**, choose **Add a custom app**
  under **Custom apps**, paste the URL above and click **Next**. You can add
  it only on the website; afterwards it also works in the mobile app. If it
  is not you, which is most players, paste the prompt below into the
  ordinary Gemini chat.
* **Gemini in a terminal.** For people at home in a command line; if that is
  not you, skip it. In 2026 Google split its terminal tools: free personal
  accounts moved from Gemini CLI to Antigravity CLI (`agy`), and Gemini CLI
  now serves Gemini Code Assist Standard and Enterprise licenses and paid API
  keys. Use the one your account works with:

  ```bash
  # Antigravity CLI
  agy mcp add --type http andresbench https://mcp.andresbench.moe/mcp

  # Gemini CLI
  gemini mcp add --scope user --transport http andresbench https://mcp.andresbench.moe/mcp
  ```

  Without `--scope user`, Gemini CLI adds the server to the current folder
  only. Run `agy mcp list` or `gemini mcp list` to see that it is connected.
  To edit the settings by hand instead, Gemini CLI reads
  `~/.gemini/settings.json`:

  ```json
  {
    "mcpServers": {
      "andresbench": {
        "httpUrl": "https://mcp.andresbench.moe/mcp"
      }
    }
  }
  ```

  The key is `httpUrl`; `url` in the same place means the older SSE
  transport, and this server will not connect that way. Antigravity CLI
  reads `~/.gemini/config/mcp_config.json` and calls the key `serverUrl`.
  We checked these commands against Google's documentation; we have not run
  them against the server.
* **Gemini Enterprise** (Google's work product). An administrator adds the
  server: in the Google Cloud console open **Gemini Enterprise**, your app,
  **Connected Data Stores**, **New data store**, **Custom MCP Server**, and
  choose **No authentication**. Your organization's policy may block this.
* **DeepSeek.** We found no way to add an MCP server to the DeepSeek chat
  (chat.deepseek.com and its apps). Use the prompt below. If you are
  comfortable with software that asks for an API key, there is another way:
  a chat app or editor extension that supports MCP servers and lets you pick
  DeepSeek as its model, such as Cherry Studio or Cline and Roo Code in VS
  Code. You give it your own DeepSeek API key (the API is a separate,
  pay-per-use service from the free chat) and add the URL above as a remote
  server of the **Streamable HTTP** kind. DeepSeek then runs the engine
  itself. We have not tested these clients and their menus differ. Paste an
  API key only into software you trust.
* **Any other chat** (Grok, Mistral, Qwen and so on). If yours has a place to
  add a custom MCP connector or server, use the URL above with no sign-in.
  If it does not, use the prompt below.

### Claude Code

```bash
claude mcp add --transport http andresbench https://mcp.andresbench.moe/mcp
```

Run `/mcp` in a session to see that it is connected.

### Cursor and other MCP clients

Any client that speaks MCP over HTTP ("Streamable HTTP") can use the URL.
In Cursor, add it to `~/.cursor/mcp.json`, or `.cursor/mcp.json` in a
project:

```json
{
  "mcpServers": {
    "andresbench": {
      "url": "https://mcp.andresbench.moe/mcp"
    }
  }
}
```

### On your own computer

You can run the server yourself from the repository, with Node 22:
`cd mcp && npm ci && npm run build`, then point your client at
`node /path/to/mcp/dist/server.mjs`. Steps for Claude Code, Claude Desktop
and Cursor are in [mcp/README.md](../mcp/README.md).

### Agents that read skills

If your agent reads Agent Skills (Claude Code and others), copy
[skills/andresbench](../skills/andresbench/SKILL.md) into its skills
folder. It teaches the agent the notation, the loop and the link, and
tells it to use the connector when there is one.

## Without a connector: paste this prompt

It works in any chat, Gemini and DeepSeek included. Paste it as the first
message of a chat, then describe your rotation. The assistant will write the
`.rot` text and a link. It cannot check the rotation or count damage, so
open the link and look at **Health of the model** and the numbers on the
site.

```
You are helping me write a rotation for Andre's Bench, a damage calculator for
Arknights: Endfield (https://andresbench.moe). I describe in words what my team does.
You write it in the site's .rot notation and give me a link that opens it. You cannot
calculate damage: the site does. Do not invent skills, combo conditions or numbers, and
do not change what I said to make the rotation look valid. If something is unclear, ask
me.

The .rot notation, one step per line:

title: My rotation
team: Lifeng, Chen Qianyu, Pogranichnik, Endministrator
Lifeng: BS
Endministrator: BA > FS
Chen Qianyu: CS
Pogranichnik: CS~

team: lists the four operators in squad order (write a dash for an empty slot). English
names, short names such as Chen, and Russian names all work. Spell each name exactly
(Endministrator, not Endminister) and write it the same way in team: and in the steps.
If you are not sure of a name, ask me.
A step is "Operator: ACTION". "A > B" means the same operator presses A, then B.
Actions: BA basic attack chain (up to the Final Strike), FS Final Strike, FIN Finisher,
DIVE dive attack, BS battle skill, CS combo skill, ULT ultimate, DODGE perfect dodge,
WAIT 2.5s a pause. WAIT is a step like the others and needs an operator:
"Lifeng: WAIT 2.5s". A line with only WAIT is not a step. If I mention a pause without
its length ("a couple of seconds"), ask me how long; do not pick a number.
A number after BS or CS (BS2, CS1) is the stage of a skill with several presses, not a
skill level.
After an action: ~ optional, ? not sure, ! pressed with perfect timing (only if I said I
did).
The steps are the order of presses, not times. The site works out the timing, the waits
and whether a combo may fire.
A comment is # to the end of the line, or [text] at the end of a line. "variant: name"
starts an alternative version of the same team.

When the rotation is written, give me two things.
1. The rotation as a code block, to paste into the Import box on the site's track
screen.
2. A link: https://andresbench.moe/#track?text= followed by the same rotation,
URL-encoded, with | between lines and + for spaces. For example:
https://andresbench.moe/#track?text=team:+Lifeng,+Chen+Qianyu|Lifeng:+BS|Chen+Qianyu:+CS
Write & as %26 and # as %23. Put the link on a line of its own, as plain text.

Then tell me to open the link and read "Health of the model" on the site: that is where
problems such as a combo without its trigger show up.
```

If your chat cuts the link or turns it into something else, copy the code
block instead and paste it into **Import** on the track screen. Both ways
end in the same draft.

## Example requests

* **Write it from words.** "My team is Lifeng, Chen, Pogranichnik and
  Endministrator. I open with Lifeng's battle skill, then Endmin's basic
  attack chain into the final strike, then Chen's combo. Check it against
  Rhodagn and tell me the damage."
* **Use your builds.** "My UID is 123456789. Play the same rotation with my
  builds, and tell me which operators used a starter build instead."
* **Fix a rotation.** "This rotation says Pogranichnik's combo has no
  trigger. Why? Fix it without changing what I meant." Then paste your
  `.rot` text.
* **Compare.** "Compare two openings for the same team: Chen's battle skill
  first, or Endmin's first. Which does more damage over the first cycle, and
  does either have problems?"

## What to trust

* **The numbers come from the engine.** It is the same code and the same
  data as the site. The assistant should quote what the engine returned. If
  it gives a number without having run your rotation, ask it to run it.
  (Without a connector it cannot: read the numbers on the site.)
* **Builds are starter builds unless you say otherwise.** A starter build is
  a stand-in (skills at 9, a 4★ weapon, the AIC Fieldwork set), not your
  account. Give a UID or the builds. An Enka showcase lists only the
  operators you put on display: everyone else plays a starter build, and the
  assistant should tell you who.
* **The link opens with the builds stored in your own browser.** Your
  numbers on the site match the assistant's only if the builds match.
* **Read "not counted".** It lists what the rotation depends on but the
  engine does not model. Read it before you decide one rotation beats
  another. [What to trust](guide.md#what-to-trust) explains the three kinds
  of number.
* **Steps are an order, not times.** The engine places each press at the
  earliest moment the game allows. A problem it reports is a signal: a
  step you left out, or a combo that cannot fire yet. An assistant should
  not rewrite your rotation into something else to make the problem go
  away. If it did, say so.
* **The assistant can still misread you.** Open the link and check that the
  steps are the ones you meant.

## Privacy

* **What the hosted server receives.** With the hosted server
  (`mcp.andresbench.moe`) your rotation and, if you gave one, your UID or
  builds are sent to that server: each call carries what your assistant
  passes it, plus an enemy name. This is not the site's promise that a
  link's rotation never reaches a server. That promise is about links, and
  it is kept (see below); an assistant calling the server is a different
  path.
* **What it does with them.** It computes the answer in memory and keeps
  nothing. There are no accounts, no database and no files. Its log has one
  line per call: the tool's name, how long it took, ok or error. It never
  logs a rotation, a UID or a build, and the web server in front of it
  keeps no access log. A showcase you asked for stays in memory for 60
  seconds, so that re-running a rotation does not fetch it again, and then
  it is dropped. You can check this in the
  [source](https://github.com/andresbench/calculator/tree/main/mcp/src).
* **Your UID.** To read a showcase the server asks Enka.Network through the
  site's proxy, the same one the site's Enka import uses
  (`enka.andresbench.moe`). So the UID goes to `mcp.andresbench.moe`, then
  to the proxy, then to Enka; the proxy and Enka see it, as they do when
  you import on the site.
* **Your AI service.** Whoever runs your assistant (Anthropic, OpenAI,
  Cursor and so on) sees everything in the conversation: your messages,
  the rotation, the UID, the engine's replies. It has its own rules for
  keeping them, and the server cannot change them.
* **The link.** The rotation in a link sits after the `#`. A browser never
  sends that part to a server, so opening the link does not send your
  rotation to the site. The assistant has written it in the chat, though,
  and the MCP server received it when the assistant simulated it.
* **The server is small and shared.** It is open to anyone and limits how
  fast it can be called. If it says it is busy, wait a minute. A
  rotation can be up to 20 KB and 300 steps.
* **This page.** Visits to it are counted like the site's other pages,
  without cookies: that the page was opened, nothing else. The site's
  [guide](guide.md#your-data-stays-in-this-browser) says what is counted.
