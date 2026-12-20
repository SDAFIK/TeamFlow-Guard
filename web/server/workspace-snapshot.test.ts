import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/[...path]/route";

const { rpc, getUser } = vi.hoisted(() => ({rpc:vi.fn(),getUser:vi.fn()}));
vi.mock("server-only", () => ({}));
vi.mock("@/server/supabase", () => ({supabaseServer: async () => ({auth:{getUser},rpc})}));
const id = "d92d765b-9b79-4fe3-a494-ae4000000001";
function request(query = "?include=workspace&selected=a") {
  vi.stubEnv("TEAMFLOW_BACKEND","supabase");
  const path = ["projects",id,"dashboard"];
  return GET(new NextRequest("http://localhost/api/" + path.join("/") + query), {params:Promise.resolve({path})});
}
afterEach(() => {vi.unstubAllEnvs();vi.resetAllMocks();});

it("serves one authorized plan version with downstream impact and explicitly fictional stale evidence", async () => {
  getUser.mockResolvedValue({data:{user:{id:"member"}}});
  rpc.mockResolvedValue({data:{
    workspace:{id,name:"Sample",plan_version:4,is_demo:true,tracked_branch:"main"},
    role:"viewer",members:[],proposals:[],audit:[],
    tasks:[{id:"a",key:"A",status:"blocked"},{id:"b",key:"B",status:"todo"}],
    edges:[{predecessor_id:"a",successor_id:"b"}],
    evidence:[{id:"signal",task_id:"a",kind:"dependency",origin:"seed",active:true,payload:{},observed_at:"2020-01-01T00:00:00Z"}]
  }});
  const response = await request();
  expect(response.status).toBe(200);
  expect(rpc).toHaveBeenCalledExactlyOnceWith("tf_snapshot",{w:id});
  expect(await response.json()).toMatchObject({
    overview:{project:{role:"viewer"},plan_version:4},
    graph:{selected_task_id:"a",downstream_ids:["b"],plan_version:4},
    risks:[{active:true,stale_evidence:true,severity:"high",affected_task_ids:["b"],evidence:{origin:"seed"}}],
    audit:[],proposals:[],integrations:{mode:"demo"}
  });
  expect(await (await request("")).json()).not.toHaveProperty("graph");
});

it("does not send a snapshot after a membership denial or missing session", async () => {
  getUser.mockResolvedValueOnce({data:{user:null}}).mockResolvedValueOnce({data:{user:{id:"member"}}});
  expect((await request()).status).toBe(401);
  expect(rpc).not.toHaveBeenCalled();
  rpc.mockResolvedValue({error:{code:"42501",message:"Denied"}});
  const denied = await request();
  expect(denied.status).toBe(403);
  expect(await denied.json()).not.toHaveProperty("overview");
});
