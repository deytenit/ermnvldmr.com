/**
 * Inline bootstrapper script that registers a transparent default Trusted Types policy.
 * This prevents runtime DOM-based XSS injection crashes in React 19, Hextra, and third-party DOM sinks
 * when `require-trusted-types-for 'script'` is enforced via Content-Security-Policy.
 */
export const TRUSTED_TYPES_INIT_SCRIPT =
  '(function(){if(typeof window!=="undefined"&&window.trustedTypes&&window.trustedTypes.createPolicy){try{window.trustedTypes.createPolicy("default",{createHTML:function(s){return s},createScript:function(s){return s},createScriptURL:function(u){return u}});}catch(e){}}})();';
