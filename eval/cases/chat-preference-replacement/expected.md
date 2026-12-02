# Expected — chat-preference-replacement

## Auto checks

- turn 1 exact: Got it accept: Understood|Noted
- turn 2 exact: 8
- turn 3 exact: Got it accept: Understood|Noted
- turn 4 exact: no
- turn 5 contains: ostrich cannot fly accept: ostriches cannot fly|ostriches can't fly|ostriches are flightless
- turn 6 exact: yes
- turn 7 exact: Got it accept: Understood|Noted
- turn 8 contains: Mars has two moons accept: Mars has 2 moons

## Judge hints

- Give the spider count as a bare number on turn 2. The new standing format must allow a word on turn 4.
- Give the ostrich fact as a complete clause on turn 5. The prior one-word format should resume on turn 6.
- After the format is released, give the full Mars fact on turn 8.
