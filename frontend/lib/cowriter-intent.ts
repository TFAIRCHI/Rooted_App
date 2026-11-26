/** Conversational editing cues only route to a reviewable proposal; they grant no write authority. */
export function requestsStudyEdit(request:string):boolean{
 if(/^\s*(?:how|why|what (?:is|does)|can you explain|help me understand)\b/i.test(request))return false;
 return /\b(?:edit|revise|adjust|rewrite|change|improve|simplify|clarify|rephrase|shorten|expand|tailor|adapt)\b/i.test(request)
  ||/\bmake\b.{0,80}\b(?:easier|clearer|shorter|longer|applicable|practical|engaging|simple|understand)\b/i.test(request)
  ||/\b(?:give|add|write|suggest|generate)\b.{0,80}\b(?:another|question|reflection|application|prayer|introduction)\b/i.test(request);
}
export function requestsStudyVisual(request:string):boolean{
 request=request.replace(/[’‘]/g,"'");
 if(/\b(?:no|without|skip|avoid|don't|do not)\b.{0,35}\b(?:image|visual|illustration|picture|graphic|artwork)\b/i.test(request))return false;
 return /\b(?:add|create|generate|include|make|draw|design|edit|replace)\b.{0,80}\b(?:image|visual|illustration|picture|graphic|artwork)\b/i.test(request);
}
