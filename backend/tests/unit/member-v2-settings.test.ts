import {test} from 'node:test';
import assert from 'node:assert/strict';
import {config} from '../../src/infrastructure/config.js';

test('G02 application settings default off and require an explicit deployment enable',()=>{
  const previous=process.env.ROOTED_MEMBER_V2_ENABLED;
  try{
    delete process.env.ROOTED_MEMBER_V2_ENABLED;
    assert.equal(config().memberV2Enabled,false);
    for(const value of ['false','TRUE','1',' true','true ','malformed']){
      process.env.ROOTED_MEMBER_V2_ENABLED=value;assert.equal(config().memberV2Enabled,false);
    }
    process.env.ROOTED_MEMBER_V2_ENABLED='true';assert.equal(config().memberV2Enabled,true);
  }finally{if(previous===undefined)delete process.env.ROOTED_MEMBER_V2_ENABLED;else process.env.ROOTED_MEMBER_V2_ENABLED=previous;}
});
