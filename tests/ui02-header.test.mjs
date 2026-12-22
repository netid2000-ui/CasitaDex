import assert from "node:assert/strict";
import test from "node:test";
import {stackTitleTools as stack} from "../src/headerLayout.ts";
test("native header keeps the title and actions reachable as width or type changes", () => {
  for (const [width,scale,large,want] of [
    [320,1,false,true],[359,1,false,true],[360,1,false,false],
    [390,1,false,false],[390,1.22,false,false],[390,1.31,false,true],[411,1.3,false,false],[390,1.6,false,true],
    [844,1.6,false,false],[844,2.3,false,true],[768,1,true,true],
    [NaN,0,false,false],[0,1.4,false,true],[390,1,false,false],
  ]) assert.equal(stack(width,scale,large),want);
});
