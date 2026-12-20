/* Browser-level UX checks against an isolated, explicitly simulated API.
 * No live credentials or persistent workspace mutations are used here.
 * For real Supabase/API acceptance, run the separate hosted journey tests.
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const BASE = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3100";
const OWNER = "be88714b-5076-4d28-a261-a99000000001";
const OTHER = "be88714b-5076-4d28-a261-a99000000002";
const WORKSPACE = "d92d765b-9b79-4fe3-a494-ae4000000001";
const firstTask = {
  id: "6cf69563-82e6-49a4-9cf7-a04000000001", key: "APP-101",
  title: "Plan the first sprint", description: "Agree on scope with the team",
  status: "todo", owner_id: OWNER, position: 1, version: 1,
  reviewer_id: null, priority: "normal", estimate_hours: 8, due_at: null,
};

function model(role) {
  const store = {
    role, isDemo:false, replays:[], version: 1, tasks: [{...firstTask}], risks:[], edges: [], proposals: [], audit: [{id:"mock-audit-1",actor_id:OWNER,actor_name:"Asha (mock)",kind:"workspace.created",summary:"Workspace created (simulated)",created_at:new Date().toISOString(),plan_version:1,changes:[]}], githubRepo:null,
    members: [
      {id:OWNER,name:"Asha (mock)",email:"asha@example.invalid",role:role==="viewer"?"viewer":"lead",specialty:"Product",available_hours:24},
      {id:OTHER,name:"Jin (mock)",email:"jin@example.invalid",role:"contributor",specialty:"Frontend",available_hours:20},
    ],
    invites: [{id:"expired-fixture",email:"expired.person@example.invalid",role:"member",expires_at:new Date(Date.now()-86400000).toISOString(),accepted_at:null,revoked_at:null}], emailRequests:[], settings: {
      id: WORKSPACE, name: "Sample UX workspace", description: "Isolated browser fixture",
      tracked_branch: "main", review_threshold_hours: 24, plan_version: 1,
      my_role: role === "viewer" ? "viewer" : "owner", invitation_email_configured:role!=="viewer",
    },
  };
  return store;
}

async function mockApi(page, state) {
  await page.route("**/api/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const pathname = url.pathname;
    const method = request.method();
    const input = ["POST", "PATCH", "PUT"].includes(method) ? request.postDataJSON() : {};
    const json = (data, status=200) => route.fulfill({status,contentType:"application/json",body:JSON.stringify(data)});
    const base = `/api/projects/${WORKSPACE}`;
    if (pathname === "/api/me") return json({id:OWNER,name:"Asha (mock)",email:"asha@example.invalid"});
    if (pathname === "/api/projects" && method==="GET") return json([{id:WORKSPACE,name:state.settings.name,role:state.role,is_demo:state.isDemo}]);
    if (pathname === `${base}/dashboard`) {
      const overview = {project:{id:WORKSPACE,name:state.settings.name,role:state.role},
      description:state.settings.description,is_demo:state.isDemo,fixture_label:state.isDemo?"Fictional evidence":"",
      plan_version:state.version,as_of:new Date().toISOString(),
      tasks:state.tasks,members:state.members,
      counts:{total:state.tasks.length,...Object.fromEntries(["todo","in_progress","blocked","done"].map(s=>[s,state.tasks.filter(t=>t.status===s).length]))},
    };
      if (!state.bundle || url.searchParams.get("include") !== "workspace") return json(overview);
      return json({overview, graph:{nodes:state.tasks,edges:state.edges,plan_version:state.version,
        selected_task_id:url.searchParams.get("selected"),downstream_ids:[],upstream_ids:[]},
        risks:state.risks, proposals:state.proposals, audit:state.audit,
        integrations:{ai_configured:Boolean(state.mockAI),ai_provider:"gemini",github_configured:false,mode:"demo"}});
    }
    if (pathname === `${base}/dependencies`) return json({
      nodes:state.tasks,edges:state.edges,plan_version:state.version,
      selected_task_id:url.searchParams.get("selected"),downstream_ids:[],upstream_ids:[],
    });
    if (pathname === `${base}/risks`) return json(state.risks);
    if (pathname === `${base}/availability` && method==="PUT"){if(state.role==="viewer")return json({message:"Read-only access"},403);state.members[0].available_hours=input.hours;state.members[0].availability_start=input.start_at;state.members[0].availability_end=input.end_at;return json({message:"saved"});}
    if (pathname === `${base}/demo-events` && method==="POST"){state.replays.push(input);return json([]);}
    if (pathname === `${base}/proposals` && method==="GET") return json(state.proposals);
    if (pathname === `${base}/audit`) return json(url.searchParams.has("limit") ? {items:state.audit,next_cursor:null} : state.audit);
    if (pathname === `${base}/integrations`) return json({
      ai_configured:false,ai_provider:"gemini",ai_model:null,github_configured:false,mode:"manual",
    });
    if (pathname === `${base}/settings` && method==="GET") return json({
      ...state.settings,plan_version:state.version,members:state.members.map(m=>({...m,role:m.id===OWNER?state.settings.my_role:"member"})),
    });
    if (pathname === `${base}/github-readiness` && method==="GET") return json({repository:state.githubRepo,app_bound:false,app_credentials:false,webhook_configured:false,ingestion_configured:false,mappings:[],tracked_branch:"main",email_configured:state.settings.invitation_email_configured,is_demo:false});
    if (pathname === `${base}/github` && method==="GET" && state.role==="viewer") return json({connected:true,repository:"fixture/private-repo",mode:"app",runs:[],warning:null,pulls:[{number:7,title:"Private PR (simulated)",draft:false,updated_at:new Date().toISOString(),html_url:"https://github.com/fixture/private-repo/pull/7"}],deliveries:[{id:1,event:"workflow_run",action:"completed",status_code:202,delivered_at:new Date().toISOString()}],observed_at:new Date().toISOString()});
    if (pathname === `${base}/github` && method==="GET") return json({
      connected:!!state.githubRepo,repository:state.githubRepo,warning:null,
      runs:state.githubRepo?[{id:99,name:"Validation (simulated)",status:"completed",conclusion:"success",html_url:`https://github.com/${state.githubRepo}/actions/runs/99`,created_at:"2026-11-10T12:00:00Z"}]:[],
    });
    if (pathname === `${base}/github` && method==="POST") {
      if (state.role === "viewer") return json({message:"Manager access required"},403);
      state.githubRepo=input.repository?.replace("https://github.com/", "") ?? null;
      state.version++;
      return json({repository:state.githubRepo,plan_version:state.version});
    }
    if (pathname === `${base}/settings` && method==="PUT") {
      if (state.role==="viewer") return json({message:"Manager access required"},403);
      Object.assign(state.settings,input);
      return json({message:"saved"});
    }
    if (pathname === `${base}/invitations` && method==="GET") return json(state.invites);
    if (pathname === `${base}/invitations` && method==="POST") {
      if(state.role==="viewer") return json({message:"Manager access required"},403);
      const invitation={id:"mock-invite-"+state.invites.length,email:input.email,role:input.role,expires_at:new Date(Date.now()+7*86400000).toISOString(),accepted_at:null,revoked_at:null};
      state.invites.push(invitation);
      if(input.send_email) state.emailRequests.push(input.email);
      return json({...invitation,token:state.invites.length.toString(16).padStart(64,"a"),email_status:input.send_email?"accepted":"not_requested"});
    }
    if (pathname === `${base}/tasks` && method==="POST") {
      if (state.role==="viewer") return json({message:"Read-only access"},403);
      const task={...firstTask,...input,id:"6cf69563-82e6-49a4-9cf7-a04000000002",status:"todo",position:state.tasks.length+1,version:1,reviewer_id:null,priority:"normal"};
      state.tasks.push(task);state.version++;
      return json(task);
    }
    if (pathname === `${base}/dependencies/validate` && method==="POST") return json({message:"valid"});
    if (pathname === `${base}/proposals` && method==="POST") {
      if (state.role==="viewer") return json({message:"Read-only access"},403);
      state.proposals.push({id:"b4187604-f837-4f11-b0bd-575000000001",title:input.title,explanation:"Simulated dependency proposal; requires human approval.",source:"team",status:"pending",stale:false,actions:input.actions,evidence_ids:[],assumptions:[],risk_id:null,base_plan_version:input.base_plan_version,created_at:new Date().toISOString()});
      return json(state.proposals.at(-1));
    }
    if (pathname === `${base}/members/${OTHER}/role` && method==="PUT") {
      return json({message:"updated"});
    }
    return json({message:`Missing simulated endpoint: ${method} ${pathname}`},404);
  });
}

async function run(viewport, role="lead") {
  const label = `${viewport.width}px-${role}`;
  const browser = await chromium.launch({
    headless:true,...(process.env.PLAYWRIGHT_EXECUTABLE ? {executablePath:process.env.PLAYWRIGHT_EXECUTABLE} : {}),
    args:["--no-sandbox"],
  });
  const page = await browser.newPage({viewport,deviceScaleFactor:1,reducedMotion:"reduce"});
  const failures=[];
  page.on("pageerror",error=>failures.push(error.message));
  const state=model(role);
  try {
    await mockApi(page,state);
    await page.goto(`${BASE}/overview`,{waitUntil:"networkidle"});
    const skip=page.getByRole("link",{name:"Skip to main content",exact:true});
    await page.keyboard.press("Tab");
    assert.equal(await skip.evaluate(node=>node===document.activeElement),true,"skip link should be first keyboard focus");
    await page.keyboard.press("Enter");
    assert.equal(await page.evaluate(()=>document.activeElement?.id),"main","skip link must focus main");
    assert.equal(await page.evaluate(()=>matchMedia("(prefers-reduced-motion: reduce)").matches),true,"reduced motion should be honored by browser context");
    await page.getByRole("heading",{name:"Delivery overview"}).waitFor();
    await page.getByRole("region",{name:"Your next action"}).waitFor();
    await page.getByRole("progressbar",{name:"Completed tasks"}).waitFor();
    await page.getByRole("region",{name:"TeamFlow Guard brand hero"}).waitFor();
    await page.getByRole("region",{name:"TeamFlow Guard brand hero"}).getByText("See risks early. Keep humans in control.",{exact:true}).waitFor();
    await page.getByRole("region",{name:"Workspace connection shortcuts"}).getByRole("button",{name:/Connect your team/}).waitFor();
    await page.getByRole("region",{name:"Workspace connection shortcuts"}).getByRole("button",{name:/Connect GitHub project/}).waitFor();
    await page.getByRole("region",{name:"TeamFlow Guard brand hero"}).getByRole("button",{name:"Connect GitHub",exact:true}).waitFor();
    await page.getByRole("region",{name:"Delivery statistics"}).getByText("Delivery risks",{exact:true}).waitFor();
    await page.getByRole("region",{name:"Team collaboration"}).getByText("Jin (mock)",{exact:true}).waitFor();
    await page.getByRole("region",{name:"Risk category breakdown"}).waitFor();
    await page.getByRole("button",{name:"Search workspace",exact:true}).click();
    await page.getByRole("searchbox",{name:"Search tasks, teammates and risks"}).fill("APP-101");
    await page.getByRole("dialog",{name:"Search workspace"}).getByText("APP-101 · Plan the first sprint",{exact:true}).waitFor();
    await page.getByRole("button",{name:"Close dialog",exact:true}).click();
    await page.getByRole("button",{name:"Recent team activity",exact:true}).click();
    await page.getByRole("dialog",{name:"Recent team activity"}).getByText("Workspace created (simulated)").waitFor();
    await page.getByRole("button",{name:"Close activity",exact:true}).click();

    if (viewport.width < 600) {
      const navToggle = page.getByRole("button", { name: "Open navigation" });
      assert.equal(await navToggle.getAttribute("aria-controls"), "workspace-navigation");
      assert.equal(await page.locator(".sidebar").isVisible(), false, "closed mobile navigation must not be keyboard-visible");
      await navToggle.click();
      await page.getByRole("dialog", { name: "Navigation" }).waitFor();
      await page.keyboard.press("Escape");
      await page.getByRole("dialog", { name: "Navigation" }).waitFor({ state: "hidden" });
      await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Open navigation");
      assert.equal(await page.locator(".sidebar").isVisible(), false, "Escape hides the mobile navigation");
      await navToggle.click();
    }
    await page.getByRole("button",{name:"Risk Center",exact:true}).click();
    await page.getByRole("region",{name:"Risk protection overview"}).waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1),false,"risk overview has no overflow");

    const exportButton = page.getByRole("button",{name:"Export visible risks (CSV)"});
    assert.equal(await exportButton.isDisabled(), true, "empty risk report cannot be downloaded");
    // Simulated source evidence only. This is not a real GitHub delivery or production workspace.
    state.risks = [{
      id:"mock-risk-1",severity:"high",reason:"Example downstream impact",active:true,
      affected_task_ids:[],stale_evidence:false,
      evidence:{id:"mock-evidence-1",task_id:firstTask.id,kind:"ci_failure",
        title:"Example failing CI",detail:"Simulated API fixture",origin:"replay",
        active:true,observed_at:new Date().toISOString()},
    }];
    await page.reload({waitUntil:"networkidle"});
    await page.getByRole("region",{name:"Risk protection overview"}).waitFor();
    const readyExport=page.getByRole("button",{name:"Export visible risks (CSV)"});
    assert.equal(await readyExport.isEnabled(), true, "export enabled when a visible risk exists");
    const [incidentDownload] = await Promise.all([page.waitForEvent("download"),readyExport.click()]);
    const reportCsv=fs.readFileSync(await incidentDownload.path(),"utf8");
    assert.match(reportCsv,/mock-evidence-1/,"export contains source evidence ID");
    assert.match(reportCsv,/APP-101/,"export contains source task key");
    assert.match(reportCsv,/SAVED WORKSPACE/,"export labels saved workspace data");
    assert.match(reportCsv,/Example downstream impact/,"export contains rule-based explanation");
    const missingTargetRisk = {...state.risks[0], affected_task_ids:["missing-task"]};
    state.risks=[];
    await page.reload({waitUntil:"networkidle"});
    await page.getByRole("region",{name:"Risk protection overview"}).waitFor();
    if (viewport.width<600) await page.getByRole("button",{name:"Open navigation"}).click();
    await page.getByRole("button",{name:"Task Board",exact:true}).click();
    if (role==="lead") {
      await page.getByRole("button",{name:"Create task",exact:true}).first().click();
      await page.getByRole("dialog",{name:"Create a task"}).waitFor();
      await page.getByLabel("Task title").fill("Ship the shared dashboard");
      await page.getByRole("dialog").getByRole("button",{name:"Create task"}).click();
      await page.getByText("Ship the shared dashboard").first().waitFor();
      await page.reload({waitUntil:"networkidle"});
      await page.getByText("Ship the shared dashboard").first().waitFor();
      assert.equal(state.tasks.length,2,"task persisted across simulated reload");
    } else {
      assert.equal(await page.getByRole("button",{name:"Create task",exact:true}).count(),0,"viewer has no write entrypoint");
    }

    if (viewport.width<600) await page.getByRole("button",{name:"Open navigation"}).click();
    await page.getByRole("button",{name:"Dependencies",exact:true}).click();
    await page.getByRole("heading",{name:"Dependency map"}).waitFor();
    await page.getByRole("region",{name:"Risk impact visualizer"}).waitFor();
    await page.getByText("No active risk evidence is mapped to tasks in this workspace.").waitFor();
    const savedEdgesBeforeVisual=JSON.stringify(state.edges);
    await page.getByRole("button",{name:"Risk paths",exact:true}).isDisabled().then(disabled=>assert.equal(disabled,true,"no active risk source must disable focus lens"));
    assert.equal(JSON.stringify(state.edges),savedEdgesBeforeVisual,"read-only risk map must not update saved edges");
    state.risks = [missingTargetRisk];
    await page.reload({waitUntil:"networkidle"});
    const impact = page.getByRole("region",{name:"Risk impact visualizer"});
    await impact.getByText(/1 downstream task missing from the current graph/).waitFor();
    assert.equal(await impact.getByRole("button").count(),0,"a missing task has no action");
    fs.mkdirSync("evidence",{recursive:true});
    await impact.screenshot({path:path.join("evidence",`impact-missing-${label}.png`)});
    state.risks = [];
    await page.reload({waitUntil:"networkidle"});
    const taskSelect=page.getByRole("combobox",{name:"Find dependency task"});
    await taskSelect.selectOption(state.tasks[0].id);
    await page.getByRole("button",{name:"Open task",exact:true}).waitFor();
    await page.getByRole("button",{name:"Fit all",exact:true}).click();
    await page.getByRole("button",{name:"Reset layout",exact:true}).click();
    await taskSelect.selectOption("");
    if(role==="lead") {
      await page.getByRole("button",{name:"Propose dependency"}).click();
      await page.getByRole("dialog",{name:"Propose a dependency"}).waitFor();
      await page.getByRole("dialog").getByRole("button",{name:"Validate & create proposal"}).click();
      await page.getByRole("dialog",{name:"Propose a dependency"}).waitFor({state:"hidden"});
      assert.equal(state.proposals.length,1,"dependency proposal recorded, not auto-approved");
      assert.equal(state.edges.length,0,"dependency edges unchanged pending approval");
    } else {
      assert.equal(await page.getByRole("button",{name:"Propose dependency"}).isDisabled(),true,"viewer cannot propose");
    }

    if (viewport.width<600) await page.getByRole("button",{name:"Open navigation"}).click();
    await page.getByRole("button",{name:"Team & invitations",exact:true}).first().click();
    await page.getByRole("heading",{name:"Your team",exact:true}).waitFor();
    const readiness=page.getByRole("region",{name:"Integration readiness"});
    await readiness.getByText("Repository authorization",{exact:true}).waitFor();
    await readiness.getByText("Gemini not configured",{exact:true}).waitFor();
    await readiness.getByText("Repository not connected",{exact:true}).waitFor();
    await page.getByRole("searchbox",{name:"Search team members"}).fill("Jin");
    await page.locator(".settings-member-list").getByText("Jin (mock)",{exact:true}).waitFor();
    assert.equal(await page.locator(".settings-member-list").getByText("Asha (mock)",{exact:true}).count(),0);
    await page.getByRole("searchbox",{name:"Search team members"}).fill("");
    if(role==="lead") {
      await page.getByLabel("Teammate email").fill("new.person@example.invalid");
      await page.getByRole("button",{name:"Generate invitation link"}).click();
      await page.getByRole("textbox",{name:"Private invitation link"}).waitFor();
      const emailDraft = page.getByRole("link",{name:"Open email draft"});
      assert.match(await emailDraft.getAttribute("href"),/^mailto:/,"invitation offers a real email draft");
      const gmailDraft=page.getByRole("link",{name:"Open Gmail draft",exact:true});
      const gmailURL=new URL(await gmailDraft.getAttribute("href"));
      assert.equal(gmailURL.origin,"https://mail.google.com");
      assert.equal(gmailURL.searchParams.get("to"),"new.person@example.invalid");
      assert.match(gmailURL.searchParams.get("body"),/\/join#[a-f0-9]+/,"Gmail draft retains the private invitation link");
      await page.getByRole("button",{name:"Renew invitation",exact:true}).click();
      assert.equal(await page.getByLabel("Teammate email").inputValue(),"expired.person@example.invalid");
      await page.getByRole("checkbox",{name:"Send invitation email now"}).check();
      await page.getByRole("button",{name:"Send invitation email",exact:true}).click();
      await page.getByText("Invitation accepted by the email provider. Delivery to the inbox is not yet confirmed.",{exact:true}).waitFor();
      assert.deepEqual(state.emailRequests,["expired.person@example.invalid"],"only explicitly requested simulated email");
      await page.getByLabel("Repository URL or owner/name").fill("SDAFIK/TeamFlow-Guard");
      await page.getByRole("button",{name:"Link repository"}).click();
      await page.getByText("Public GitHub repository linked",{exact:true}).waitFor();
      await readiness.getByText("Public repository view",{exact:true}).waitFor();
      await readiness.getByText("Read-only public workflow status can be displayed. This does not enable signed webhook evidence ingestion.",{exact:true}).waitFor();
      await page.getByText("Validation (simulated)").waitFor();
      assert.equal(state.githubRepo,"SDAFIK/TeamFlow-Guard","GitHub link persisted in the simulated workspace");
    } else {
      assert.equal(await page.getByRole("button",{name:"Generate invitation link"}).count(),0,"viewer cannot invite");
      assert.equal(await page.getByRole("button",{name:"Link repository"}).count(),0,"viewer cannot link repositories");
      await page.getByText("GitHub App repository configured",{exact:true}).waitFor();
      await page.getByText("#7 Private PR (simulated)",{exact:true}).waitFor();
      await page.getByText("workflow run · completed",{exact:true}).waitFor();
      assert.equal(await page.getByRole("checkbox",{name:"Send invitation email now"}).count(),0,"viewer cannot send invitations");
    }
    await page.getByRole("button",{name:/View team capacity/}).click();
    await page.getByRole("heading",{name:"Team capacity",exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1),false,"capacity page fits viewport");
    if(role==="lead"){
      const form=page.getByRole("form",{name:"Your planning availability"});
      await form.getByLabel("Available hours").fill("16");
      await form.getByLabel("From (local date)").fill("2026-11-12");
      await form.getByLabel("Until (exclusive)").fill("2026-11-12");
      assert.equal(await form.getByRole("button",{name:"Save availability"}).isDisabled(),true);
      await form.getByLabel("Until (exclusive)").fill("2026-11-14");
      await form.getByRole("button",{name:"Save availability"}).click();
      await page.getByText("Your availability was saved.").waitFor();
      assert.equal(state.members[0].available_hours,16);
      assert.ok(state.members[0].availability_end>state.members[0].availability_start);
    }else assert.equal(await page.getByRole("form",{name:"Your planning availability"}).count(),0);
    if(viewport.width<600) await page.getByRole("button",{name:"Open navigation"}).click();
    await page.getByRole("button",{name:"Audit Log",exact:true}).click();
    await page.getByRole("heading",{name:"Audit log",exact:true}).waitFor();
    await page.getByRole("region",{name:"Audit history"}).getByText("Workspace created (simulated)",{exact:true}).waitFor();
    if(viewport.width<600) await page.getByRole("button",{name:"Open navigation"}).click();
    await page.getByRole("button",{name:/^Decision Inbox(?:\s+\d+)?$/}).click();
    await page.getByRole("heading",{name:"Decision inbox",exact:true}).waitFor();
    if(role==="lead"&&state.proposals.length){
      const savedVersion=state.version,savedEdges=JSON.stringify(state.edges);
      await page.locator(".proposal-list").getByRole("button").first().click();
      await page.getByRole("dialog",{name:"Review recovery proposal"}).waitFor();
      assert.deepEqual(failures,[],"proposal dialog must render without runtime exceptions");
      await page.getByRole("region",{name:"Current versus proposed plan"}).waitFor();
      await page.getByText("Current plan v"+savedVersion,{exact:true}).waitFor();
      await page.getByText("Dependency change is a proposal only.",{exact:false}).waitFor();
      assert.equal(state.version,savedVersion,"viewing recovery comparison cannot approve a plan");
      assert.equal(JSON.stringify(state.edges),savedEdges,"comparison cannot change dependencies");
      await page.getByRole("button",{name:"Close dialog"}).click();
    }
    if(role==="lead"){
      state.isDemo=true;
      await page.goto(`${BASE}/overview`,{waitUntil:"networkidle"});
      await page.getByRole("region",{name:"TeamFlow Guard brand hero"}).getByRole("button",{name:"Replay demo scenario"}).click();
      const dialog=page.getByRole("dialog",{name:"Replay a demo event"});
      await dialog.getByRole("button",{name:/Upstream work blocked/}).click();
      const oldVersion=state.version;
      await dialog.getByRole("button",{name:"Replay event"}).click();
      await dialog.waitFor({state:"hidden"});
      assert.equal(state.replays.at(-1).kind,"dependency");
      assert.equal(state.version,oldVersion,"demo replay does not change approved plan");
    }
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1);
    assert.equal(overflow,false,`horizontal overflow at ${label}`);
    assert.deepEqual(failures,[],`client errors at ${label}`);
    fs.mkdirSync("evidence",{recursive:true});
    await page.screenshot({path:path.join("evidence",`ux-mock-${label}.png`),fullPage:true});
    console.log(`PASS ${label}: simulated tasks, dependencies, email invites, public GitHub link and team permissions; no overflow or page errors`);
  } finally {await browser.close();}
}

async function checkRecoveryAndMap(width) {
  const browser = await chromium.launch({
    headless: true, executablePath: process.env.PLAYWRIGHT_EXECUTABLE || undefined,
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage({viewport:{width,height:850},reducedMotion:"reduce"});
    page.setDefaultTimeout(15000);
    const state = model("lead");
    await mockApi(page, state);
    state.bundle = true;
    state.isDemo = true;
    state.risks = [{id:"fixture",severity:"high",reason:"A check failed",active:true,
      affected_task_ids:["unavailable"],stale_evidence:true,evidence:{id:"example",task_id:firstTask.id,
      kind:"ci_failure",title:"Simulated build failure",detail:"Fixture only",origin:"seed",
      active:true,observed_at:"2025-01-01T00:00:00Z"}}];
    let signedIn = false;
    let demoRequests = 0;
    let available = false;
    await page.route("**/api/me", route => signedIn ? route.fallback() : route.fulfill({status:401,json:{}}));
    await page.route("**/api/auth/demo-availability", route => route.fulfill({json:{available}}));
    await page.route("**/api/auth/demo", route => {
      demoRequests++;
      signedIn = demoRequests === 2;
      return signedIn ? route.fulfill({json:{id:WORKSPACE}}) :
        route.fulfill({status:503,json:{message:"Temporary outage"}});
    });
    await page.goto(BASE+"/login");
    const retryDemo = page.getByRole("button",{name:"Check live demo again"});
    await retryDemo.waitFor();
    await page.getByRole("link",{name:"Explore sample workspace"}).waitFor();
    available = true;
    await retryDemo.click();
    const enterDemo = page.getByRole("button",{name:/Enter Live Demo/});
    await enterDemo.click();
    await retryDemo.click();
    assert.equal(demoRequests,1,"checking availability must not create a session");
    let attempts = 0;
    let failures = 1;
    await page.route("**/dashboard**", route => {
      attempts++;
      if (failures > 0) {
        failures--;
        return route.fulfill({status:503,json:{message:"Simulated temporary outage"}});
      }
      return route.fallback();
    });
    await enterDemo.click();
    await page.getByRole("heading",{name:"Delivery overview"}).waitFor();
    assert.equal(demoRequests,2);
    assert.equal(attempts, 2);
    failures = 2;
    await page.reload();
    await page.getByRole("button",{name:"Retry workspace"}).click();
    await page.getByRole("heading",{name:"Delivery overview"}).waitFor();
    assert.equal(attempts, 5);
    const shell = await page.locator(".shell").elementHandle();
    if (width < 700) await page.getByRole("button",{name:"Open navigation"}).click();
    const nav = page.getByRole("button",{name:/Risk Center/}).first();
    await nav.focus();
    await page.keyboard.press("Enter");
    const row = page.locator(".signal-item").first();
    await row.waitFor();
    assert.equal(await shell.evaluate(el=>el.isConnected),true);
    assert.equal(attempts,5,"switching views must reuse the snapshot");
    assert.match(await row.innerText(),/Asha .*mock/);
    assert.match(await row.innerText(),/Fictional seeded evidence/);
    assert.match(await row.innerText(),/Verify stale evidence/);
    await row.locator("summary").focus();
    await page.keyboard.press("Space");
    await row.getByText("Task unavailable").waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    await page.goBack();
    await page.getByRole("heading",{name:"Delivery overview"}).waitFor();
    await page.goForward();
    await row.waitFor();
    failures = 2;
    await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
    await page.getByText(/Showing potentially stale data/).waitFor();
    assert.ok(await row.isVisible());
    await page.getByRole("button",{name:"Retry workspace"}).click();
    await page.getByText(/Showing potentially stale data/).waitFor({state:"hidden"});
    await page.route("**/dashboard**",route=>route.fulfill({status:403,json:{}}),{times:1});
    await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
    await page.getByRole("button",{name:"Retry workspace"}).waitFor();
    assert.equal(await row.count(),0,"access denial clears the old snapshot");
    state.risks = [];
    for (let index = 1; index < 8; index++) {
      const task = {...firstTask, id:"task-"+index, key:"APP-"+(101+index),position:index+1};
      state.edges.push({predecessor_id:state.tasks[index-1].id,successor_id:task.id});
      state.tasks.push(task);
    }
    await page.goto(BASE+"/dependencies");
    await page.getByRole("button",{name:"Fit all",exact:true}).click();
    await page.locator(".compact-label").first().waitFor();
    const pane = page.locator(".react-flow__pane").first();
    await pane.evaluate(node=>node.scrollIntoView({block:"center"}));
    const bounds = await pane.boundingBox();
    await page.mouse.move(bounds.x+20,bounds.y+80);
    const viewport = page.locator(".react-flow__viewport").first();
    const transform = () => viewport.evaluate(node=>getComputedStyle(node).transform);
    const before = await transform();
    const scroll = await page.evaluate(()=>window.scrollY);
    await page.mouse.wheel(0,240);
    await page.waitForFunction(y=>window.scrollY>y,scroll);
    assert.equal(await transform(),before);
    await page.getByRole("button",{name:"Read cards",exact:true}).click();
    await page.locator(".compact-label").first().waitFor({state:"hidden"});
    assert.notEqual(await transform(),before);
    console.log("PASS", width, "transient and manual workspace recovery, page scroll and card zoom");
  } finally {
    await browser.close();
  }
}

async function checkDecisionFallback() {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE || undefined});
  try {
    const page = await browser.newPage({viewport:{width:390,height:850}, reducedMotion:"reduce"});
    page.setDefaultTimeout(12000);
    const state = model("lead");
    state.isDemo = state.bundle = state.mockAI = true;
    state.risks = [{id:"ci",severity:"high",reason:"Fixture failure",active:true,affected_task_ids:[],
      stale_evidence:false,evidence:{id:"example",task_id:firstTask.id,kind:"ci_failure",title:"Simulated build failure",
        detail:"Fixture only",origin:"replay",active:true,observed_at:new Date().toISOString()}}];
    await mockApi(page,state);
    await page.route("**/risks/ci/recovery-options",route=>route.fulfill({json:{options:[
      {id:"priority",title:"Raise priority",effect:"Prioritize investigation",tradeoff:"Other work may wait"}
    ]}}));
    let calls = 0;
    await page.route("**/risks/ci/analyze**",route=>{
      if (route.request().url().includes("mode=gemini")) {
        calls++;
        return route.fulfill({status:503,json:{message:"Gemini timed out. Use a rule-based suggestion."}});
      }
      const proposal = {id:"example-proposal",title:"Simulated priority change",explanation:"Fixture",
        source:"rules",status:"pending",stale:false,actions:[{task_id:firstTask.id,field:"priority",before:"normal",after:"high"}],
        evidence_ids:["example"],assumptions:[],risk_id:"ci",base_plan_version:1,created_at:new Date().toISOString()};
      state.proposals.push(proposal);
      return route.fulfill({json:proposal});
    });
    await page.route("**/proposals/example-proposal/decision",route=>{
      assert.equal(route.request().postDataJSON().decision,"approve");
      state.proposals[0].status="approved";
      state.tasks[0].priority="high";
      state.version++;
      return route.fulfill({json:{ok:true}});
    });
    const click = name=>page.getByRole("button",{name,exact:true}).click();
    await page.goto(BASE+"/overview");
    await page.getByRole("region",{name:"Your next action"}).getByRole("button",{name:"Trace impact"}).click();
    await click("Compare recovery options");
    await click("Analyze with Gemini");
    await page.getByText(/Gemini timed out/).waitFor();
    assert.equal(calls,1);
    await click("Use recommended rule-based option");
    await page.getByRole("dialog",{name:"Review recovery proposal"}).waitFor();
    assert.equal(state.version,1);
    await click("Approve & apply");
    await page.getByRole("region",{name:"Recovery decision recorded"}).waitFor();
    assert.equal(state.version,2);
    assert.equal(state.risks[0].active,true);
    console.log("PASS simulated timeout, rule fallback, explicit lead approval and still-active CI");
  } finally {await browser.close()}
}

(async()=>{
  await checkDecisionFallback();
  await checkRecoveryAndMap(1440);
  await checkRecoveryAndMap(390);
  await run({width:1440,height:900},"lead");
  await run({width:768,height:1024},"lead");
  await run({width:390,height:844},"lead");
  await run({width:390,height:844},"viewer");
})().catch(error=>{console.error(error);process.exitCode=1;});
