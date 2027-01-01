import {it,expect,vi} from "vitest";
import {analyze} from "../dist/review";
import {createReview, questions, tasks, change, addConfirmed} from "../app/decisions";
import {propose,acceptPatch} from "../app/patches";
import {reviewRequest} from "../app/api/review/handler";

const model = vi.hoisted(()=>vi.fn());
vi.mock("@google/genai",()=>({GoogleGenAI:class { models={generateContent:model} }}));
const review=(text:string,rows=analyze(text))=>createReview({text,rows,replies:[],approved:[],mode:"Local",edits:{}});
const requests:[string,string[]][]=[
  ["Need a portfolio site",["portfolio site"]],
  ["Build a website with a contact form. No login.",["website","contact form"]],
  ["Design a mobile app",["mobile app"]],
  ["Android app",["Android app"]],
  ["Logo",["Logo"]],
  ["Design three logo concepts.",["three logo concepts"]],
  ["Poster for our fest. We will supply the logo.",["Poster"]],
  ["Create two posters",["two posters"]],
  ["Make 5 Instagram posts",["5 Instagram posts"]],
  ["Social posts",["Social posts"]],
  ["Edit my wedding video",["Edit my wedding video"]],
  ["Video editing",["Video editing"]],
  ["Write a blog post",["Write a blog post"]],
  ["Draft an article on robotics",["Draft an article on robotics"]],
  ["Create a 10-slide presentation",["10-slide presentation"]],
  ["Pitch deck",["Pitch deck"]],
  ["Raina Dey",[]],["Hello there",[]],["asdf random xyz",[]],["123456",[]],
];
it.each(requests)("request %s",(text,expected)=>{
  const r=review(text);
  expect(r.rows.filter(d=>d.key==="task").map(d=>d.quote)).toEqual(expected);
  if(!expected.length) expect(r.rows).toEqual([]);
  if(!/site/.test(text)) expect(questions(r).join(" ")).not.toMatch(/pages|launch|supply the text/i);
  expect(new Set(questions(r)).size).toBe(questions(r).length);
  for(const d of r.rows) expect(text.slice(d.start,d.end)).toBe(d.quote);
});
it.each(["Launch on 3 May.","Use five pages.","We'll supply the copy.","Done when the form works.","Menu only for launch."])("reply %s",reply=>{
  const r=review("Build a website. Maybe online ordering later.");
  const [patch]=propose(r,reply);
  expect(patch).toBeDefined();
  expect(r.replies).toEqual([]);
  expect(acceptPatch(r,patch,reply).replies).toEqual([reply]);
});
it("requires individual approval for a unique new Gemini quote",async()=>{
  const text="Draw a sundial. No payments. Maybe a clock later.";
  model.mockResolvedValue({text:JSON.stringify(["sundial","Sundial","clock","payments","inventory"].map(quote=>({quote,status:"Confirmed",key:"task",question:""})))});
  const response=await reviewRequest(new Request("https://example.test",{method:"POST",body:JSON.stringify({text})}),{GEMINI_API_KEY:"fixture"},()=>false);
  expect(response.status).toBe(200);
  const r=review(text,(await response.json()).rows);
  const candidates=r.rows.filter(d=>d.key==="task");
  expect(candidates.map(d=>d.quote)).toEqual(["sundial"]);
  expect(tasks(addConfirmed(r))).toEqual([]);
  expect(tasks(change(r,candidates[0],"approve"))).toEqual(candidates);
});

it.each(requests)("Gemini fixture or invalid input: %s",async(text,expected)=>{
  model.mockClear();
  model.mockResolvedValue({text:JSON.stringify(expected.map(quote=>({quote,status:"Confirmed",key:"task",question:""})))});
  const response=await reviewRequest(new Request("https://example.test",{method:"POST",body:JSON.stringify({text})}),{GEMINI_API_KEY:"fixture"},()=>false);
  if(!expected.length){
    expect(response.status).toBe(422);
    expect(model).not.toHaveBeenCalled();
    expect((await response.json()).error).toContain("Need a portfolio site");
    return;
  }
  expect(response.status).toBe(200);
  const r=review(text,(await response.json()).rows);
  expect(tasks(r)).toEqual([]);
  expect(r.rows.filter(d=>d.key==="task" && d.corroborated).map(d=>d.quote)).toEqual(expected);
});
it.each([
  ["Hi Raina. A logo for our website. Thanks!","logo"],
  ["Can you build a website?","website"],
  ["Please create 3 posts for Instagram","3 posts for Instagram"],
  ["Make a landing page","landing page"],
  ["Write website copy","Write website copy"],
  ["Create a poster ASAP by 5 May","poster"]
])("keeps follow-ups relevant for %s",(text,quote)=>{
  const r=review(text);
  expect(r.rows.filter(d=>d.key==="task").map(d=>d.quote)).toEqual([quote]);
  expect(questions(r).join(" ")).not.toContain("What should we deliver");
  if(quote!=="website") expect(questions(r).join(" ")).not.toMatch(/pages|launch/);
  if(text.includes("5 May")) expect(questions(r)).toHaveLength(1);
});
