use valoric_core::wasm::merge_events;

#[test]
fn text_merge_lww() {
    // Every fixture carries its anchor node: a text node without one is
    // refused at the merge boundary (text_unanchored, sweep-13 FINDING 3).
    let log_a = concat!(
        "{\"seq\":1,\"t\":100,\"w\":\"human\",\"kind\":\"set\",\"payload\":{\"path\":\"root/0\",\"fields\":{\"tag\":0}}}\n",
        "{\"seq\":2,\"t\":101,\"w\":\"human\",\"kind\":\"set\",\"payload\":{\"path\":\"content:root/0/Hello\",\"fields\":{\"active\":1}}}\n",
    );
    let log_b = concat!(
        "{\"seq\":1,\"t\":200,\"w\":\"human\",\"kind\":\"set\",\"payload\":{\"path\":\"root/0\",\"fields\":{\"tag\":0}}}\n",
        "{\"seq\":2,\"t\":201,\"w\":\"human\",\"kind\":\"set\",\"payload\":{\"path\":\"content:root/0/World\",\"fields\":{\"active\":1}}}\n",
    );

    let merged = merge_events(log_a, log_b).unwrap();

    // Both should be in the merged log because they have distinct paths
    assert!(merged.contains("content:root/0/Hello"));
    assert!(merged.contains("content:root/0/World"));

    // If they set the exact same text, LWW applies to the fields
    let log_a_same = concat!(
        "{\"seq\":1,\"t\":100,\"w\":\"human\",\"kind\":\"set\",\"payload\":{\"path\":\"root/0\",\"fields\":{\"tag\":0}}}\n",
        "{\"seq\":2,\"t\":102,\"w\":\"human\",\"kind\":\"set\",\"payload\":{\"path\":\"content:root/0/Same\",\"fields\":{\"active\":1}}}\n",
    );
    let log_b_same = concat!(
        "{\"seq\":1,\"t\":200,\"w\":\"human\",\"kind\":\"set\",\"payload\":{\"path\":\"root/0\",\"fields\":{\"tag\":0}}}\n",
        "{\"seq\":2,\"t\":202,\"w\":\"human\",\"kind\":\"set\",\"payload\":{\"path\":\"content:root/0/Same\",\"fields\":{\"active\":2}}}\n",
    );

    let merged_same = merge_events(log_a_same, log_b_same).unwrap();
    // In an append-only log, merge unions the events. Fold applies LWW.
    // The later timestamp (t: 202, active: 2) appears after t: 102 in the sorted log.
    assert!(merged_same.contains("\"active\":1"));
    assert!(merged_same.contains("\"active\":2"));

    // Check that t: 202 appears after t: 102
    let pos1 = merged_same.find("\"active\":1").unwrap();
    let pos2 = merged_same.find("\"active\":2").unwrap();
    assert!(pos2 > pos1);
}
