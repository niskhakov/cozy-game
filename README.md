# Picnic Defenders 🧺🦝

A cozy low-poly co-op mobile game built for **Supabase Builder Day — Seoul**.

Cute forest animals (cats, dogs, frogs, bunnies) defend a village picnic from waves of
raccoon thieves. Attacks fire automatically, survivors-style. Everyone in the room can join
from their phone, and every wave scales with how many people are playing.

## Stack
- Three.js (low-poly models generated in code, no external assets)
- Supabase Realtime (Presence + Broadcast) for multiplayer, Postgres for records
- Static site, deployable to Vercel as-is

## Run locally
```sh
python3 -m http.server 5173
# open http://localhost:5173
```
