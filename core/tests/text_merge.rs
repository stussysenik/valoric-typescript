use valoric_core::wasm::merge_events;

#[test]
fn text_merge_lww() {
    let log_a = "{\"seq\":1,\"t\":100,\"w\":\"human\",\"kind\":\"set\",\"payload\":{\"path\":\"content:root/0/Hello\",\"fields\":{\"active\":1}}}\n";
    let log_b = "{\"seq\":1,\"t\":200,\"w\":\"human\",\"kind\":\"set\",\"payload\":{\"path\":\"content:root/0/World\",\"fields\":{\"active\":1}}}\n";
    
    let merged = merge_events(log_a, log_b).unwrap();
    
    // Both should be in the merged log because they have distinct paths
    assert!(merged.contains("content:root/0/Hello"));
    assert!(merged.contains("content:root/0/World"));
    
    // If they set the exact same text, LWW applies to the fields
    let log_a_same = "{\"seq\":1,\"t\":100,\"w\":\"human\",\"kind\":\"set\",\"payload\":{\"path\":\"content:root/0/Same\",\"fields\":{\"active\":1}}}\n";
    let log_b_same = "{\"seq\":1,\"t\":200,\"w\":\"human\",\"kind\":\"set\",\"payload\":{\"path\":\"content:root/0/Same\",\"fields\":{\"active\":2}}}\n";
    
    let merged_same = merge_events(log_a_same, log_b_same).unwrap();
    // In an append-only log, merge unions the events. Fold applies LWW.
    // The later timestamp (t: 200, active: 2) appears after t: 100 in the sorted log.
    assert!(merged_same.contains("\"active\":1"));
    assert!(merged_same.contains("\"active\":2"));
    
    // Check that t: 200 appears after t: 100
    let pos1 = merged_same.find("\"active\":1").unwrap();
    let pos2 = merged_same.find("\"active\":2").unwrap();
    assert!(pos2 > pos1);
}
