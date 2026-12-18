import assert from "node:assert/strict";
import test from "node:test";
import redirect from "./apex.mjs";

for (const origin of ["http://kernelui.com", "https://kernelui.com", "http://www.kernelui.com"]) {
  for (const path of ["/", "/components/select/?source=a%20b&v=1&v=2", "//example.org/"]) {
    test(`canonical redirect for ${origin}${path}`, () => {
      const response = redirect.fetch(new Request(origin + path));
      assert.equal(response.status, 308);
      assert.equal(response.headers.get("location"), "https://www.kernelui.com" + path);
    });
  }
}
