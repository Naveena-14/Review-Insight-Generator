const test = require("node:test");
const assert = require("node:assert/strict");
const { isPublicRequestAllowed, redact, publicDemoMiddleware } = require("../src/middleware/publicDemo");
test("public mode denies every write except stateless single inference and ad generation", () => {
  for (const [verb, path] of [["POST","/reviews"],["POST","/reviews/upload-csv"],["POST","/reviews/abc/analyze"],["PUT","/reviews/abc"],["DELETE","/ads/abc"],["POST","/ads"],["POST","/ml/predict/batch"],["POST","/new-feature"]]) {
    assert.equal(isPublicRequestAllowed(verb,path),false);
  }
  assert.equal(isPublicRequestAllowed("POST","/ml/predict"),true);
  assert.equal(isPublicRequestAllowed("POST","/ads/generate/"),true);
  assert.equal(isPublicRequestAllowed("GET","/dashboard"),true);
});
test("redaction preserves aggregates while removing review text, summaries and excerpts", () => {
  const d = redact({ summary:{ totalReviews: 5 }, recentReviews:[{reviewId:"abc",review:"secret review",summary:"secret summary",contentHash:"hash",rating:5}], aspects:[{positiveExcerpts:[{excerpt:"secret excerpt"}],positive:4}] });
  assert.deepEqual(d.summary,{totalReviews:5});
  assert.equal(d.recentReviews[0].rating,5);
  assert.equal(d.aspects[0].positive,4);
  assert.ok(!JSON.stringify(d).includes("secret"));
  assert.ok(!JSON.stringify(d).includes("contentHash"));
});
test("middleware blocks requests before controller execution",()=>{
  let called=false, result, status;
  const res={status(s){status=s;return this;},json(body){result=body;return this;}};
  publicDemoMiddleware({method:"POST",path:"/reviews"},res,()=>{called=true;});
  assert.equal(status,403);
  assert.equal(result.error,"PUBLIC_DEMO_READ_ONLY");
  assert.equal(called,false);
});
