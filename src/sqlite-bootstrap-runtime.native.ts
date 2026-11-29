import AsyncStorage from "@react-native-async-storage/async-storage";
import {createSqliteBootstrapCoordinator,createSqliteDiagnosticRecorder} from "./sqlite-bootstrap";
// Fixed phase/category/code/timings only, newest eight events in private local storage.
// Logging/persistence is best effort and never waits on or retries collection SQLite.
const diagnostics=createSqliteDiagnosticRecorder((key,value)=>AsyncStorage.setItem(key,value));
export const sqliteBootstrap=createSqliteBootstrapCoordinator(event=>{
  diagnostics.record(event);
  console.warn("CasitaDex SQLite startup",event);
});
