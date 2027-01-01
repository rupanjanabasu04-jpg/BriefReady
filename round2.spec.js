const {test,expect} = require("@playwright/test");
const fs = require("node:fs");
const origin = process.env.BASE_URL || "http://127.0.0.1:3000";

for (const width of [1440,390]) test.describe("Round 2 at "+width,()=>{
  test.use({viewport:{width,height:850},isMobile:width===390,hasTouch:width===390});
  test("keyboard review, recovery and handoff",async({page,context})=>{
    await context.grantPermissions(["clipboard-read","clipboard-write"],{origin});
    await page.goto(origin,{waitUntil:"networkidle"});
    const input=page.locator("#request");
    const button=name=>page.getByRole("button",{name,exact:true});
    const enter=async name=>button(name).press("Enter");
    for(const text of ["Raina Dey","123","Hey there","qwerty xyz","একটি লোগো চাই"]){
      await input.fill(text);
      await input.press("Control+Enter");
      await expect(page.locator("form [role=alert]")).toContainText("Need a portfolio site");
      await expect(input).toHaveValue(text);
    }
    await input.fill("Need a portfolio site. No login. Launch on 3 May. Launch on 8 May.");
    await enter("Start over");
    await page.keyboard.press("Escape");
    await expect(input).toHaveValue(/portfolio site/);
    await page.getByLabel("Remember draft").check();
    await context.setOffline(true);
    await expect(page.locator("form")).toContainText("offline");
    await input.press("Control+Enter");
    await enter("“portfolio site”");
    await expect(page.locator("#source mark")).toHaveText("portfolio site");
    await expect(page.locator("#findings")).toContainText("Clashing dates");
    await expect(page.locator("#findings")).toContainText("No login");
    await enter("Edit");
    await page.getByLabel("Task wording").fill("Add login");
    await expect(button("Save edit")).toBeDisabled();
    await enter("Cancel");
    await enter("Add to checklist");
    await page.locator("#reply").fill("Launch on 3 May.");
    await enter("Preview changes →");
    await enter("Approve");
    await enter("Undo last approval");
    await expect(page.locator("#findings")).toContainText("Clashing dates");
    await expect(page.locator(".saveState")).toHaveText("Saved");
    await context.setOffline(false);
    await page.reload({waitUntil:"networkidle"});
    await expect(page.locator("#reply")).toHaveValue("Launch on 3 May.");
    await enter("Brief");
    await enter("Copy brief");
    const content=await page.locator("#draft").inputValue();
    expect(content).toContain("☐ portfolio site");
    expect(content).toContain("No login");
    expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe(content);
    const download=page.waitForEvent("download");
    await enter("Download PDF");
    const bytes=fs.readFileSync(await (await download).path(),"latin1");
    expect(bytes.startsWith("%PDF-")).toBe(true);
    expect(bytes).toContain(Buffer.from("portfolio site","utf16le").swap16().toString("hex"));
    await page.evaluate(()=>{window.open=()=>({location:{replace(url){window.shared=url}}})});
    await enter("WhatsApp");
    const url=new URL(await page.evaluate(()=>window.shared));
    expect(url.origin).toBe("https://wa.me");
    expect(url.searchParams.get("text")).toBe(content);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
});

test("Gemini-only suggestions need an individual approval",async({page})=>{
  await page.route("**/api/capabilities",route=>route.fulfill({json:{gemini:true}}));
  await page.route("**/api/review",route=>route.fulfill({json:{mode:"gemini",rows:[
    {key:"task",status:"Confirmed",quote:"sundial",message:"sundial",suggested:true},
    {key:"task",status:"Confirmed",quote:"logo",message:"logo",corroborated:true}
  ]}}));
  await page.goto(origin,{waitUntil:"networkidle"});
  await page.locator("#request").fill("Draw a sundial. Make a logo.");
  await page.getByLabel("Use Gemini").check();
  const click=name=>page.getByRole("button",{name,exact:true}).click();
  await click("Review request");
  await click("Add all confirmed");
  await click("Brief");
  await expect(page.locator("#draft")).not.toHaveValue(/sundial/);
  await click("Review");
  await click("“sundial”");
  await expect(page.locator("#source mark")).toHaveText("sundial");
  await click("Add to checklist");
  await click("Brief");
  await expect(page.locator("#draft")).toHaveValue(/☐ sundial/);
});

test("Return to brief keeps the edited request recoverable",async({page})=>{
  await page.goto(origin,{waitUntil:"networkidle"});
  const input=page.locator("#request");
  const click=name=>page.getByRole("button",{name,exact:true}).click();
  await input.fill("Logo");
  await input.press("Control+Enter");
  await click("Edit request");
  await input.fill("Logo and a new poster");
  await click("Return to brief");
  await click("Edit request");
  await click("Restore edited request");
  await expect(input).toHaveValue("Logo and a new poster");
});
