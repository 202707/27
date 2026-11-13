
  ➜  Local:   <http://localhost:5173/>
  ➜  Network: <http://192.168.29.43:5173/>
     Running DevCommand (`cargo  run --no-default-features --color always --`)

  🚧 Please note that development mode is slower than production.
        Info Watching /Users/2.o/businesskit/src-tauri for changes...
   Compiling businesskit v0.0.24 (/Users/2.o/businesskit/src-tauri)
error[E0382]: use of moved value: `actor`
   --> src/commands/domains.rs:809:66
    |
745 |     let actor = resolve_actor_id(&conn, &profile_id, state.inner(), None)...
    |         ----- move occurs because `actor` has type `std::string::String`, which does not implement the `Copy` trait
746 |
747 |     for (row_id, domain, tld) in targets {
    |     ------------------------------------ inside of this loop
...
809 |                     renew_price, transfer_price, price_currency, actor, n...
    |                                                                  ^^^^^ value moved here, in previous iteration of loop
    |
help: consider cloning the value if the performance cost is acceptable
    |
809 |                     renew_price, transfer_price, price_currency, actor.clone(), now, row_id, profile_id.clone()
    |                                                                       ++++++++

For more information about this error, try `rustc --explain E0382`.
error: could not compile `businesskit` (lib) due to 1 previous error
