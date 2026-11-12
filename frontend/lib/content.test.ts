import { expect, it } from "vitest";
import { contentPayload, type ContentDraft } from "./content";

const quiz={type:"multiple_choice" as const,prompt:"What did Peter say Jesus has?",choices:["The words of eternal life","A new boat","A place to hide"],correctIndex:0,explanation:"Peter points to Jesus' words as the source of life.",reference:"John 6:68"};
const draft:ContentDraft={title:"Study",body:"Body",reflection:"Reflect",discussionQuestion:"Discuss",application:"Act",outboundPreview:"Preview",referencesText:"John 6:68"};

it("preserves an existing quiz on ordinary edits and removes it when requested",()=>{
  expect(contentPayload(draft,{quiz}).quiz).toEqual(quiz);
  expect(contentPayload({...draft,quiz:null},{quiz}).quiz).toBeUndefined();
  expect(contentPayload({...draft,quiz:{...quiz,correctIndex:1}},{quiz}).quiz?.correctIndex).toBe(1);
});

it("preserves and explicitly removes a matching activity",()=>{
  const matching={type:"matching" as const,prompt:"Match each statement to the passage detail.",pairs:[{left:"Peter",right:"Follower"},{left:"Jesus",right:"Teacher"},{left:"Words",right:"Eternal life"}],explanation:"Each pair reflects the reviewed passage.",reference:"John 6:68"};
  expect(contentPayload(draft,{matching}).matching).toEqual(matching);
  expect(contentPayload({...draft,matching:null},{matching}).matching).toBeUndefined();
});
