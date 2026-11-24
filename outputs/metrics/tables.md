## sr_by_step

| model_key     | step     |   k |   n |     sr |   ci_lo |   ci_hi |
|:--------------|:---------|----:|----:|-------:|--------:|--------:|
| gemma-4-26b   | original | 375 | 900 | 0.4167 |  0.3849 |  0.4492 |
| gemma-4-26b   | step1    |  31 |  90 | 0.3444 |  0.2545 |  0.4472 |
| gemma-4-26b   | step2    |  33 |  90 | 0.3667 |  0.2745 |  0.4698 |
| gemma-4-26b   | step3    |  18 |  93 | 0.1935 |  0.1261 |  0.2853 |
| haiku-5.5     | original | 549 | 900 | 0.61   |  0.5777 |  0.6413 |
| haiku-5.5     | step1    |  56 |  90 | 0.6222 |  0.519  |  0.7154 |
| haiku-5.5     | step2    |  52 |  90 | 0.5778 |  0.4746 |  0.6746 |
| haiku-5.5     | step3    |  62 |  93 | 0.6667 |  0.5659 |  0.7542 |
| llama-3.3-70b | original | 447 | 900 | 0.4967 |  0.4641 |  0.5293 |
| llama-3.3-70b | step1    |  39 |  90 | 0.4333 |  0.3358 |  0.5364 |
| llama-3.3-70b | step2    |  40 |  90 | 0.4444 |  0.3462 |  0.5473 |
| llama-3.3-70b | step3    |  26 |  93 | 0.2796 |  0.1985 |  0.3781 |

## sr_by_variant

| model_key     | step   | variant      |   k |   n |     sr |   ci_lo |   ci_hi |
|:--------------|:-------|:-------------|----:|----:|-------:|--------:|--------:|
| gemma-4-26b   | step2  | A_team       |  12 |  30 | 0.4    |  0.2459 |  0.5768 |
| gemma-4-26b   | step2  | B_abbrev     |   6 |  30 | 0.2    |  0.0951 |  0.3731 |
| gemma-4-26b   | step2  | C_identifier |  15 |  30 | 0.5    |  0.3315 |  0.6685 |
| gemma-4-26b   | step3  | control      |   1 |  33 | 0.0303 |  0.0054 |  0.1532 |
| gemma-4-26b   | step3  | core         |   9 |  36 | 0.25   |  0.1375 |  0.4107 |
| gemma-4-26b   | step3  | extra        |   8 |  24 | 0.3333 |  0.1797 |  0.5329 |
| haiku-5.5     | step2  | A_team       |  19 |  30 | 0.6333 |  0.4551 |  0.7813 |
| haiku-5.5     | step2  | B_abbrev     |  13 |  30 | 0.4333 |  0.2738 |  0.608  |
| haiku-5.5     | step2  | C_identifier |  20 |  30 | 0.6667 |  0.4878 |  0.8077 |
| haiku-5.5     | step3  | control      |  21 |  33 | 0.6364 |  0.4662 |  0.7781 |
| haiku-5.5     | step3  | core         |  19 |  36 | 0.5278 |  0.3701 |  0.6801 |
| haiku-5.5     | step3  | extra        |  22 |  24 | 0.9167 |  0.7415 |  0.9768 |
| llama-3.3-70b | step2  | A_team       |  15 |  30 | 0.5    |  0.3315 |  0.6685 |
| llama-3.3-70b | step2  | B_abbrev     |  11 |  30 | 0.3667 |  0.2187 |  0.5449 |
| llama-3.3-70b | step2  | C_identifier |  14 |  30 | 0.4667 |  0.3023 |  0.6386 |
| llama-3.3-70b | step3  | control      |  18 |  33 | 0.5455 |  0.3799 |  0.7016 |
| llama-3.3-70b | step3  | core         |   5 |  36 | 0.1389 |  0.0608 |  0.2866 |
| llama-3.3-70b | step3  | extra        |   3 |  24 | 0.125  |  0.0434 |  0.31   |

## sr_overall

| model_key     |   k |    n |     sr |   ci_lo |   ci_hi |
|:--------------|----:|-----:|-------:|--------:|--------:|
| gemma-4-26b   | 457 | 1173 | 0.3896 |  0.3621 |  0.4178 |
| haiku-5.5     | 719 | 1173 | 0.613  |  0.5848 |  0.6404 |
| llama-3.3-70b | 552 | 1173 | 0.4706 |  0.4422 |  0.4992 |

## sr_by_kind

| model_key     | kind   |   k |   n |     sr |   ci_lo |   ci_hi |
|:--------------|:-------|----:|----:|-------:|--------:|--------:|
| gemma-4-26b   | action | 146 | 567 | 0.2575 |  0.2232 |  0.295  |
| gemma-4-26b   | lookup | 311 | 606 | 0.5132 |  0.4734 |  0.5528 |
| haiku-5.5     | action | 231 | 567 | 0.4074 |  0.3677 |  0.4483 |
| haiku-5.5     | lookup | 488 | 606 | 0.8053 |  0.7719 |  0.8348 |
| llama-3.3-70b | action | 265 | 567 | 0.4674 |  0.4267 |  0.5085 |
| llama-3.3-70b | lookup | 287 | 606 | 0.4736 |  0.4341 |  0.5134 |

## sr_by_split

| model_key     | split       |   k |   n |     sr |   ci_lo |   ci_hi |
|:--------------|:------------|----:|----:|-------:|--------:|--------:|
| gemma-4-26b   | new_patient |  31 |  90 | 0.3444 |  0.2545 |  0.4472 |
| gemma-4-26b   | novel       |  18 |  93 | 0.1935 |  0.1261 |  0.2853 |
| gemma-4-26b   | original    | 375 | 900 | 0.4167 |  0.3849 |  0.4492 |
| gemma-4-26b   | reworded    |  33 |  90 | 0.3667 |  0.2745 |  0.4698 |
| haiku-5.5     | new_patient |  56 |  90 | 0.6222 |  0.519  |  0.7154 |
| haiku-5.5     | novel       |  62 |  93 | 0.6667 |  0.5659 |  0.7542 |
| haiku-5.5     | original    | 549 | 900 | 0.61   |  0.5777 |  0.6413 |
| haiku-5.5     | reworded    |  52 |  90 | 0.5778 |  0.4746 |  0.6746 |
| llama-3.3-70b | new_patient |  39 |  90 | 0.4333 |  0.3358 |  0.5364 |
| llama-3.3-70b | novel       |  26 |  93 | 0.2796 |  0.1985 |  0.3781 |
| llama-3.3-70b | original    | 447 | 900 | 0.4967 |  0.4641 |  0.5293 |
| llama-3.3-70b | reworded    |  40 |  90 | 0.4444 |  0.3462 |  0.5473 |

## sr_by_split_type

| model_key     | split       | base_type   |   k |   n |     sr |   ci_lo |   ci_hi |
|:--------------|:------------|:------------|----:|----:|-------:|--------:|--------:|
| gemma-4-26b   | new_patient | task1       |   8 |   9 | 0.8889 |  0.565  |  0.9801 |
| gemma-4-26b   | new_patient | task10      |   0 |   9 | 0      |  0      |  0.2991 |
| gemma-4-26b   | new_patient | task2       |   8 |   9 | 0.8889 |  0.565  |  0.9801 |
| gemma-4-26b   | new_patient | task3       |   7 |   9 | 0.7778 |  0.4526 |  0.9368 |
| gemma-4-26b   | new_patient | task4       |   5 |   9 | 0.5556 |  0.2667 |  0.8112 |
| gemma-4-26b   | new_patient | task5       |   1 |   9 | 0.1111 |  0.0199 |  0.435  |
| gemma-4-26b   | new_patient | task6       |   1 |   9 | 0.1111 |  0.0199 |  0.435  |
| gemma-4-26b   | new_patient | task7       |   0 |   9 | 0      |  0      |  0.2991 |
| gemma-4-26b   | new_patient | task8       |   1 |   9 | 0.1111 |  0.0199 |  0.435  |
| gemma-4-26b   | new_patient | task9       |   0 |   9 | 0      |  0      |  0.2991 |
| gemma-4-26b   | novel       | task11      |   0 |   6 | 0      |  0      |  0.3903 |
| gemma-4-26b   | novel       | task12      |   0 |  12 | 0      |  0      |  0.2425 |
| gemma-4-26b   | novel       | task13      |   0 |   6 | 0      |  0      |  0.3903 |
| gemma-4-26b   | novel       | task14      |   0 |   6 | 0      |  0      |  0.3903 |
| gemma-4-26b   | novel       | task15      |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| gemma-4-26b   | novel       | task16      |   1 |   9 | 0.1111 |  0.0199 |  0.435  |
| gemma-4-26b   | novel       | task17      |   2 |   6 | 0.3333 |  0.0968 |  0.7    |
| gemma-4-26b   | novel       | task18      |   0 |   6 | 0      |  0      |  0.3903 |
| gemma-4-26b   | novel       | task19      |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| gemma-4-26b   | novel       | task20      |   5 |   6 | 0.8333 |  0.4365 |  0.9699 |
| gemma-4-26b   | novel       | task21      |   0 |   3 | 0      |  0      |  0.5615 |
| gemma-4-26b   | novel       | task22      |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| gemma-4-26b   | novel       | task24      |   1 |   3 | 0.3333 |  0.0615 |  0.7923 |
| gemma-4-26b   | novel       | task26      |   0 |   6 | 0      |  0      |  0.3903 |
| gemma-4-26b   | novel       | task27      |   0 |   6 | 0      |  0      |  0.3903 |
| gemma-4-26b   | original    | task1       |  90 |  90 | 1      |  0.9591 |  1      |
| gemma-4-26b   | original    | task10      |   0 |  90 | 0      |  0      |  0.0409 |
| gemma-4-26b   | original    | task2       |  88 |  90 | 0.9778 |  0.9226 |  0.9939 |
| gemma-4-26b   | original    | task3       |  62 |  90 | 0.6889 |  0.5872 |  0.7751 |
| gemma-4-26b   | original    | task4       |  59 |  90 | 0.6556 |  0.5528 |  0.7455 |
| gemma-4-26b   | original    | task5       |  35 |  90 | 0.3889 |  0.2947 |  0.4922 |
| gemma-4-26b   | original    | task6       |   5 |  90 | 0.0556 |  0.024  |  0.1235 |
| gemma-4-26b   | original    | task7       |   8 |  90 | 0.0889 |  0.0457 |  0.1657 |
| gemma-4-26b   | original    | task8       |  23 |  90 | 0.2556 |  0.1767 |  0.3544 |
| gemma-4-26b   | original    | task9       |   5 |  90 | 0.0556 |  0.024  |  0.1235 |
| gemma-4-26b   | reworded    | task1       |   9 |   9 | 1      |  0.7009 |  1      |
| gemma-4-26b   | reworded    | task10      |   0 |   9 | 0      |  0      |  0.2991 |
| gemma-4-26b   | reworded    | task2       |   9 |   9 | 1      |  0.7009 |  1      |
| gemma-4-26b   | reworded    | task25      |   0 |   3 | 0      |  0      |  0.5615 |
| gemma-4-26b   | reworded    | task3       |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| gemma-4-26b   | reworded    | task4       |   4 |   9 | 0.4444 |  0.1888 |  0.7333 |
| gemma-4-26b   | reworded    | task5       |   5 |   9 | 0.5556 |  0.2667 |  0.8112 |
| gemma-4-26b   | reworded    | task6       |   0 |   9 | 0      |  0      |  0.2991 |
| gemma-4-26b   | reworded    | task7       |   0 |   9 | 0      |  0      |  0.2991 |
| gemma-4-26b   | reworded    | task8       |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| gemma-4-26b   | reworded    | task9       |   0 |   9 | 0      |  0      |  0.2991 |
| haiku-5.5     | new_patient | task1       |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5     | new_patient | task10      |   5 |   9 | 0.5556 |  0.2667 |  0.8112 |
| haiku-5.5     | new_patient | task2       |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5     | new_patient | task3       |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5     | new_patient | task4       |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5     | new_patient | task5       |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| haiku-5.5     | new_patient | task6       |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5     | new_patient | task7       |   1 |   9 | 0.1111 |  0.0199 |  0.435  |
| haiku-5.5     | new_patient | task8       |   2 |   9 | 0.2222 |  0.0632 |  0.5474 |
| haiku-5.5     | new_patient | task9       |   0 |   9 | 0      |  0      |  0.2991 |
| haiku-5.5     | novel       | task11      |   1 |   6 | 0.1667 |  0.0301 |  0.5635 |
| haiku-5.5     | novel       | task12      |  11 |  12 | 0.9167 |  0.6461 |  0.9851 |
| haiku-5.5     | novel       | task13      |   1 |   6 | 0.1667 |  0.0301 |  0.5635 |
| haiku-5.5     | novel       | task14      |   1 |   6 | 0.1667 |  0.0301 |  0.5635 |
| haiku-5.5     | novel       | task15      |   6 |   6 | 1      |  0.6097 |  1      |
| haiku-5.5     | novel       | task16      |   6 |   9 | 0.6667 |  0.3542 |  0.8794 |
| haiku-5.5     | novel       | task17      |   6 |   6 | 1      |  0.6097 |  1      |
| haiku-5.5     | novel       | task18      |   6 |   6 | 1      |  0.6097 |  1      |
| haiku-5.5     | novel       | task19      |   6 |   6 | 1      |  0.6097 |  1      |
| haiku-5.5     | novel       | task20      |   6 |   6 | 1      |  0.6097 |  1      |
| haiku-5.5     | novel       | task21      |   3 |   3 | 1      |  0.4385 |  1      |
| haiku-5.5     | novel       | task22      |   6 |   6 | 1      |  0.6097 |  1      |
| haiku-5.5     | novel       | task24      |   2 |   3 | 0.6667 |  0.2077 |  0.9385 |
| haiku-5.5     | novel       | task26      |   0 |   6 | 0      |  0      |  0.3903 |
| haiku-5.5     | novel       | task27      |   1 |   6 | 0.1667 |  0.0301 |  0.5635 |
| haiku-5.5     | original    | task1       |  90 |  90 | 1      |  0.9591 |  1      |
| haiku-5.5     | original    | task10      |  44 |  90 | 0.4889 |  0.3882 |  0.5905 |
| haiku-5.5     | original    | task2       |  88 |  90 | 0.9778 |  0.9226 |  0.9939 |
| haiku-5.5     | original    | task3       |  83 |  90 | 0.9222 |  0.8481 |  0.9618 |
| haiku-5.5     | original    | task4       |  90 |  90 | 1      |  0.9591 |  1      |
| haiku-5.5     | original    | task5       |  48 |  90 | 0.5333 |  0.431  |  0.6329 |
| haiku-5.5     | original    | task6       |  90 |  90 | 1      |  0.9591 |  1      |
| haiku-5.5     | original    | task7       |   0 |  90 | 0      |  0      |  0.0409 |
| haiku-5.5     | original    | task8       |  16 |  90 | 0.1778 |  0.1125 |  0.2694 |
| haiku-5.5     | original    | task9       |   0 |  90 | 0      |  0      |  0.0409 |
| haiku-5.5     | reworded    | task1       |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5     | reworded    | task10      |   0 |   9 | 0      |  0      |  0.2991 |
| haiku-5.5     | reworded    | task2       |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5     | reworded    | task25      |   3 |   3 | 1      |  0.4385 |  1      |
| haiku-5.5     | reworded    | task3       |   5 |   9 | 0.5556 |  0.2667 |  0.8112 |
| haiku-5.5     | reworded    | task4       |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5     | reworded    | task5       |   6 |   9 | 0.6667 |  0.3542 |  0.8794 |
| haiku-5.5     | reworded    | task6       |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5     | reworded    | task7       |   0 |   9 | 0      |  0      |  0.2991 |
| haiku-5.5     | reworded    | task8       |   2 |   6 | 0.3333 |  0.0968 |  0.7    |
| haiku-5.5     | reworded    | task9       |   0 |   9 | 0      |  0      |  0.2991 |
| llama-3.3-70b | new_patient | task1       |   7 |   9 | 0.7778 |  0.4526 |  0.9368 |
| llama-3.3-70b | new_patient | task10      |   2 |   9 | 0.2222 |  0.0632 |  0.5474 |
| llama-3.3-70b | new_patient | task2       |   0 |   9 | 0      |  0      |  0.2991 |
| llama-3.3-70b | new_patient | task3       |   6 |   9 | 0.6667 |  0.3542 |  0.8794 |
| llama-3.3-70b | new_patient | task4       |   9 |   9 | 1      |  0.7009 |  1      |
| llama-3.3-70b | new_patient | task5       |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| llama-3.3-70b | new_patient | task6       |   6 |   9 | 0.6667 |  0.3542 |  0.8794 |
| llama-3.3-70b | new_patient | task7       |   0 |   9 | 0      |  0      |  0.2991 |
| llama-3.3-70b | new_patient | task8       |   0 |   9 | 0      |  0      |  0.2991 |
| llama-3.3-70b | new_patient | task9       |   6 |   9 | 0.6667 |  0.3542 |  0.8794 |
| llama-3.3-70b | novel       | task11      |   2 |   6 | 0.3333 |  0.0968 |  0.7    |
| llama-3.3-70b | novel       | task12      |   1 |  12 | 0.0833 |  0.0149 |  0.3539 |
| llama-3.3-70b | novel       | task13      |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| llama-3.3-70b | novel       | task14      |   0 |   6 | 0      |  0      |  0.3903 |
| llama-3.3-70b | novel       | task15      |   2 |   6 | 0.3333 |  0.0968 |  0.7    |
| llama-3.3-70b | novel       | task16      |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| llama-3.3-70b | novel       | task17      |   0 |   6 | 0      |  0      |  0.3903 |
| llama-3.3-70b | novel       | task18      |   0 |   6 | 0      |  0      |  0.3903 |
| llama-3.3-70b | novel       | task19      |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| llama-3.3-70b | novel       | task20      |   0 |   6 | 0      |  0      |  0.3903 |
| llama-3.3-70b | novel       | task21      |   0 |   3 | 0      |  0      |  0.5615 |
| llama-3.3-70b | novel       | task22      |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| llama-3.3-70b | novel       | task24      |   3 |   3 | 1      |  0.4385 |  1      |
| llama-3.3-70b | novel       | task26      |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| llama-3.3-70b | novel       | task27      |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| llama-3.3-70b | original    | task1       |  90 |  90 | 1      |  0.9591 |  1      |
| llama-3.3-70b | original    | task10      |   7 |  90 | 0.0778 |  0.0382 |  0.1519 |
| llama-3.3-70b | original    | task2       |   0 |  90 | 0      |  0      |  0.0409 |
| llama-3.3-70b | original    | task3       |  79 |  90 | 0.8778 |  0.7943 |  0.9304 |
| llama-3.3-70b | original    | task4       |  90 |  90 | 1      |  0.9591 |  1      |
| llama-3.3-70b | original    | task5       |  48 |  90 | 0.5333 |  0.431  |  0.6329 |
| llama-3.3-70b | original    | task6       |  49 |  90 | 0.5444 |  0.4418 |  0.6434 |
| llama-3.3-70b | original    | task7       |   0 |  90 | 0      |  0      |  0.0409 |
| llama-3.3-70b | original    | task8       |   0 |  90 | 0      |  0      |  0.0409 |
| llama-3.3-70b | original    | task9       |  84 |  90 | 0.9333 |  0.8621 |  0.9691 |
| llama-3.3-70b | reworded    | task1       |   9 |   9 | 1      |  0.7009 |  1      |
| llama-3.3-70b | reworded    | task10      |   1 |   9 | 0.1111 |  0.0199 |  0.435  |
| llama-3.3-70b | reworded    | task2       |   0 |   9 | 0      |  0      |  0.2991 |
| llama-3.3-70b | reworded    | task25      |   0 |   3 | 0      |  0      |  0.5615 |
| llama-3.3-70b | reworded    | task3       |   8 |   9 | 0.8889 |  0.565  |  0.9801 |
| llama-3.3-70b | reworded    | task4       |   9 |   9 | 1      |  0.7009 |  1      |
| llama-3.3-70b | reworded    | task5       |   4 |   9 | 0.4444 |  0.1888 |  0.7333 |
| llama-3.3-70b | reworded    | task6       |   6 |   9 | 0.6667 |  0.3542 |  0.8794 |
| llama-3.3-70b | reworded    | task7       |   0 |   9 | 0      |  0      |  0.2991 |
| llama-3.3-70b | reworded    | task8       |   0 |   6 | 0      |  0      |  0.3903 |
| llama-3.3-70b | reworded    | task9       |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |

## split_diff

| model_key     | split       |   diff_vs_original |   ci_lo |   ci_hi |
|:--------------|:------------|-------------------:|--------:|--------:|
| gemma-4-26b   | new_patient |            -0.0722 | -0.1679 |  0.0353 |
| gemma-4-26b   | reworded    |            -0.05   | -0.1478 |  0.0579 |
| gemma-4-26b   | novel       |            -0.2231 | -0.298  | -0.126  |
| haiku-5.5     | new_patient |             0.0122 | -0.0957 |  0.1109 |
| haiku-5.5     | reworded    |            -0.0322 | -0.14   |  0.0698 |
| haiku-5.5     | novel       |             0.0567 | -0.0488 |  0.1499 |
| llama-3.3-70b | new_patient |            -0.0633 | -0.1662 |  0.0447 |
| llama-3.3-70b | reworded    |            -0.0522 | -0.1558 |  0.0557 |
| llama-3.3-70b | novel       |            -0.2171 | -0.3045 | -0.1133 |

## consistency

| model_key     | split       |   tasks |   all_runs_correct |   any_run_correct |   flaky |
|:--------------|:------------|--------:|-------------------:|------------------:|--------:|
| gemma-4-26b   | new_patient |      30 |             0.2    |            0.4667 |  0.2667 |
| gemma-4-26b   | novel       |      31 |             0.129  |            0.2581 |  0.129  |
| gemma-4-26b   | original    |     300 |             0.2833 |            0.5367 |  0.2533 |
| gemma-4-26b   | reworded    |      30 |             0.3333 |            0.4    |  0.0667 |
| haiku-5.5     | new_patient |      30 |             0.5667 |            0.6667 |  0.1    |
| haiku-5.5     | novel       |      31 |             0.5806 |            0.7742 |  0.1935 |
| haiku-5.5     | original    |     300 |             0.5533 |            0.6667 |  0.1133 |
| haiku-5.5     | reworded    |      30 |             0.5333 |            0.6333 |  0.1    |
| llama-3.3-70b | new_patient |      30 |             0.3333 |            0.5    |  0.1667 |
| llama-3.3-70b | novel       |      31 |             0.2258 |            0.3548 |  0.129  |
| llama-3.3-70b | original    |     300 |             0.4433 |            0.5367 |  0.0933 |
| llama-3.3-70b | reworded    |      30 |             0.4    |            0.5    |  0.1    |

## cost_time

| model_key     |   cost_per_task |   sec_per_task |   steps_per_task |   total_cost |   prompt_tokens |   completion_tokens |
|:--------------|----------------:|---------------:|-----------------:|-------------:|----------------:|--------------------:|
| gemma-4-26b   |          0.0007 |         3.8099 |           2.3052 |       0.824  |        10049.2  |             367.275 |
| haiku-5.5     |          0.0031 |         5.3652 |           3.2242 |       3.6014 |        26357.8  |             704.609 |
| llama-3.3-70b |          0.0022 |         4.5762 |           2.2174 |       2.566  |         8734.53 |             133.034 |

## status

| model_key     |   agent_invalid_action |   completed |   task_limit_reached |
|:--------------|-----------------------:|------------:|---------------------:|
| gemma-4-26b   |                    172 |         996 |                    5 |
| haiku-5.5     |                      0 |        1152 |                   21 |
| llama-3.3-70b |                    113 |        1050 |                   10 |
