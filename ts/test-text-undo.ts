import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import { LogEngine, coalesceEvents, applyOpToState, invertOp } from './index.ts';

describe('text undo', () => {
  it('editing text is a remove + add pair that perfectly undoes', () => {
    const log = new LogEngine();
    log.append(0, 'human', 'set', 'content:root/0/Old', { 'active': 1 });
    
    // Edit text
    log.append(1, 'human', 'mark_open', 'gesture', {});
    log.append(2, 'human', 'remove', 'content:root/0/Old', { 'active': null });
    log.append(3, 'human', 'set', 'content:root/0/New', { 'active': 1 });
    log.append(4, 'human', 'mark_close', 'gesture', {});
    
    const ops = coalesceEvents(log.events());
    const op1 = ops[0]!;
    const op2 = ops[1]!;
    
    let state = applyOpToState({}, op1);
    assert.ok('content:root/0/Old' in state);
    
    // Check fwd contains remove of Old and set of New
    assert.ok(op2.fwd['content:root/0/Old'] !== undefined);
    assert.ok(op2.fwd['content:root/0/New'] !== undefined);
    
    // Apply edit
    state = applyOpToState(state, op2);
    assert.ok(!('content:root/0/Old' in state));
    assert.ok('content:root/0/New' in state);
    
    // Undo
    const invOp = invertOp(op2);
    state = applyOpToState(state, invOp);
    
    // Restored
    assert.ok('content:root/0/Old' in state);
    assert.ok(!('content:root/0/New' in state));
  });
});
