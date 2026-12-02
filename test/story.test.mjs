import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialStory, advanceLife, storyEffects} from '../src/story.js';

test('Continue follows each incomplete Lifepath section and jumps to an unfinished year', () => {
  const c={...initialStory(),id:'guided-life',age:19};
  const next=()=>advanceLife(c,'en');
  assert.match(next().issues[0],/origins/);
  Object.assign(c.story.profile,{origin:1,language:'English',hair:1,clothing:1,detail:1});
  assert.deepEqual(next(),{done:false,issues:[]});
  assert.match(next().issues[0],/family/);
  Object.assign(c.story.profile,{family:1,parents:1,status:2,childhood:6,siblingCount:8});
  assert.deepEqual(next(),{done:false,issues:[]});
  assert.match(next().issues[0],/motivations/);
  Object.assign(c.story.profile,{person:1,value:1,trait:1,outlook:1,possession:1});
  c.story.events={17:{kind:4},19:{kind:4}};
  assert.deepEqual(next(),{done:false,issues:[]});
  assert.match(next().issues[0],/age 18/);
  c.story.events[18]={kind:4};
  assert.deepEqual(next(),{done:true,issues:[]});
  assert.deepEqual(advanceLife({...c,id:'reopened'},'it'),{done:true,issues:[]});
});

test('Lifepath effects recompute on age, debt and training changes', () => {
  const c={...initialStory(),age:19,role:'techie',career:{techie:{education:2}}};
  c.story.profile={origin:10,language:'Italian'};
  c.story.events={
    17:{kind:1,fortune:1,loss:1,amount:7,debt:true},
    18:{kind:1,fortune:2,win:5,training:'education'},
    19:{kind:1,fortune:1,loss:5,accident:1},
    20:{kind:1,fortune:2,win:2,amount:4}
  };
  assert.deepEqual(storyEffects(c),{cash:0,stats:{ATTR:-5},skills:{'language:Italian':8,education:1}});
  c.age=20;
  c.story.events[17].debt=false;
  delete c.career.techie.education;
  assert.deepEqual(storyEffects(c),{cash:-300,stats:{ATTR:-5},skills:{'language:Italian':8,education:2}});
});
