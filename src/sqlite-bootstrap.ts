/** Coordinate only first-time connection configuration/schema work. No automatic retry. */
export interface BootstrapConnection {
  execAsync(sql: string): Promise<void>;
  getFirstAsync<T>(sql: string): Promise<T | null>;
  closeAsync(): Promise<void>;
}
export type BootstrapOwner = "collection" | "reminders";
export type BootstrapPhase =
  | "open" | "busy-timeout" | "journal-read" | "journal-enable-wal" | "journal-verify"
  | "collection-foreign-keys" | "collection-synchronous" | "collection-schema"
  | "collection-metadata" | "collection-migration" | "collection-initialize"
  | "reminder-schema" | "reminder-columns" | "reminder-due-time" | "reminder-anchor-day"
  | "reminder-memory-id" | "reminder-repeat" | "initialize" | "close-failed-open";
export type BootstrapStep = <T>(phase: BootstrapPhase, work: () => Promise<T>) => Promise<T>;
export type BootstrapDiagnostic = {owner: BootstrapOwner; phase: BootstrapPhase; kind: "busy-or-locked" | "sqlite" | "other" | "stall"; code?: string; queuedMs?: number; elapsedMs?: number};
function diagnostic(owner: BootstrapOwner, phase: BootstrapPhase, error: unknown): BootstrapDiagnostic {
  const e = error && typeof error === "object" ? error as {code?: unknown; message?: unknown} : {};
  const code = typeof e.code === "string" && /^(?:ERR_INTERNAL_SQLITE_ERROR|SQLITE_(?:BUSY|LOCKED|FULL|IOERR|CANTOPEN|CORRUPT|NOTADB|READONLY|PERM|PROTOCOL)(?:_[A-Z_]+)?)$/.test(e.code) ? e.code : undefined;
  const locked = /SQLITE_(?:BUSY|LOCKED)|database (?:table )?is locked/i.test(typeof e.message === "string" ? e.message : "")
    || Boolean(code && /^SQLITE_(?:BUSY|LOCKED)/.test(code));
  return {owner, phase, kind: locked ? "busy-or-locked" : code ? "sqlite" : "other", ...(code ? {code} : {})};
}
export function createSqliteBootstrapCoordinator(report: (event: BootstrapDiagnostic) => void = () => {}, stallMs=15_000) {
  let tail: Promise<unknown> = Promise.resolve();
  function run<C extends BootstrapConnection, T>(owner: BootstrapOwner, open: () => Promise<C>, initialize: (connection: C, step: BootstrapStep) => Promise<T>): Promise<T> {
    const queuedAt=Date.now();
    const task = tail.then(async () => {
      const started=Date.now(),queuedMs=Math.max(0,started-queuedAt);
      let current:BootstrapPhase="open";
      const reported=new Set<unknown>();
      const emit=(event:BootstrapDiagnostic)=>{
        try { report({...event,queuedMs,elapsedMs:Math.max(0,Date.now()-started)}); } catch { /* diagnostic failure cannot affect startup */ }
      };
      // This timer observes only. It neither rejects nor releases the queue.
      const timer=setTimeout(()=>emit({owner,phase:current,kind:"stall"}),stallMs);
      const step: BootstrapStep = async (phase, work) => {
        const previous=current;current=phase;
        try { return await work(); }
        catch (error) {
          // Only fixed phase, owner and allowlisted error code/category; no payload or raw SQL.
          if(!reported.has(error)){reported.add(error);emit(diagnostic(owner,phase,error));}
          throw error;
        } finally { current=previous; }
      };
      let connection: C | undefined;
      try {
        connection = await step("open", open);
        const db = connection;
        await step("busy-timeout", () => db.execAsync("PRAGMA busy_timeout=3000;"));
        const mode = await step("journal-read", async () => {
          const before = await db.getFirstAsync<{journal_mode: string}>("PRAGMA journal_mode;");
          if (typeof before?.journal_mode !== "string") throw Error("SQLite journal mode unavailable");
          return before.journal_mode.toLowerCase();
        });
        if (mode !== "wal") {
          await step("journal-enable-wal", async () => {
            const result = await db.getFirstAsync<{journal_mode: string}>("PRAGMA journal_mode=WAL;");
            if (result?.journal_mode?.toLowerCase() !== "wal") throw Error("SQLite WAL initialization did not complete");
          });
        }
        await step("journal-verify", async () => {
          const actual = await db.getFirstAsync<{journal_mode: string}>("PRAGMA journal_mode;");
          if (actual?.journal_mode?.toLowerCase() !== "wal") throw Error("SQLite WAL verification failed");
        });
        return await step("initialize", () => initialize(db, step));
      } catch (error) {
        if (connection) {
          const failed = connection;
          try { await step("close-failed-open", () => failed.closeAsync()); } catch { /* keep original failure */ }
        }
        throw error;
      } finally { clearTimeout(timer); }
    });
    tail = task.then(() => undefined, () => undefined);
    return task;
  }
  return {run};
}
/** One bounded local record of recent startup diagnostics; persistence never blocks database startup. */
export const sqliteStartupDiagnosticKey="casitadex:sqlite-startup-diagnostics:v1";
export function createSqliteDiagnosticRecorder(write:(key:string,value:string)=>Promise<void>){
  let events:BootstrapDiagnostic[]=[];
  let active:Promise<void>|undefined;
  let dirty=false;
  async function drain(){
    while(dirty){
      dirty=false;
      try{await write(sqliteStartupDiagnosticKey,JSON.stringify({version:1,events}));}catch{/* never mask startup */}
    }
  }
  function record(event:BootstrapDiagnostic){
    events=[...events,event].slice(-8);
    dirty=true;
    // Coalesce while persistence is pending: at most one in-flight write and one latest snapshot.
    start();
  }
  function start(){
    if(!active)active=Promise.resolve().then(drain).finally(()=>{active=undefined;if(dirty)start();});
  }
  return {record,flush:()=>active??Promise.resolve()};
}
