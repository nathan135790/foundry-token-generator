const ID = "foundry-token-generator-dependency-test";
const PROFILE = ID + ":profile";
const IMAGE = "icons/svg/mystery-man.svg";

export function runDependencySmoke(api, isGM) {
  if (!api || typeof api.apiVersion !== "string" || typeof api.version !== "string") {
    throw new Error("Token Generator API/version missing");
  }
  for (const method of ["registerBundle", "getRegisteredProfiles", "generateNPC"]) {
    if (typeof api[method] !== "function") throw new Error("Missing API method: " + method);
  }
  api.registerBundle({
    schemaVersion: 1,
    imagePools: [{id: ID + ":images", entries: [{path: IMAGE}]}],
    namePools: [{id: ID + ":names", entries: [{value: "Rowan"}]}],
    profiles: [{id: PROFILE, occupation: "Tester", imagePoolIds: [ID + ":images"],
      fallbackNamePoolIds: [ID + ":names"], automatic: false}]
  });
  if (!api.getRegisteredProfiles().some(profile => profile.id === PROFILE)) {
    throw new Error("Registered profile not visible");
  }
  if (isGM) {
    const result = api.generateNPC(PROFILE, {rng: () => 0});
    if (result.name !== "Rowan the Tester" || result.image !== IMAGE) {
      throw new Error("Unexpected generation result: " + JSON.stringify(result));
    }
  }
  return {moduleVersion: api.version, apiVersion: api.apiVersion, generation: isGM ? "passed" : "skipped (not GM)"};
}

if (typeof Hooks !== "undefined") {
  let received = false;
  Hooks.once("foundry-token-generator.ready", api => {
    received = true;
    try {
      const result = runDependencySmoke(api, Boolean(game.user?.isGM));
      console.info(ID, "PASS", result);
    } catch (error) {
      console.error(ID, "FAIL", error);
    }
  });
  Hooks.once("ready", () => {
    // All synchronous ready listeners get a chance to emit the nested hook.
    queueMicrotask(() => {
      if (!received) console.error(ID, "FAIL: Token Generator readiness hook not received");
    });
  });
}
