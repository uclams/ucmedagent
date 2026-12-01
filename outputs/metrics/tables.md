## sr_by_step

| model_key                  | step     |   k |   n |     sr |   ci_lo |   ci_hi |
|:---------------------------|:---------|----:|----:|-------:|--------:|--------:|
| fable-5.2-cc               | original | 871 | 900 | 0.9678 |  0.9541 |  0.9775 |
| fable-5.2-cc               | step1    |  82 |  90 | 0.9111 |  0.8343 |  0.9543 |
| fable-5.2-cc               | step2    |  79 |  90 | 0.8778 |  0.7943 |  0.9304 |
| fable-5.2-cc               | step3    | 153 | 195 | 0.7846 |  0.7217 |  0.8365 |
| gemini-4-neon-low-agy      | original | 823 | 900 | 0.9144 |  0.8944 |  0.931  |
| gemini-4-neon-low-agy      | step1    |  78 |  90 | 0.8667 |  0.7813 |  0.9221 |
| gemini-4-neon-low-agy      | step2    |  69 |  90 | 0.7667 |  0.6695 |  0.842  |
| gemini-4-neon-low-agy      | step3    | 178 | 195 | 0.9128 |  0.8648 |  0.9449 |
| gemini-4-neon-medium-agy   | original | 867 | 900 | 0.9633 |  0.949  |  0.9738 |
| gemini-4-neon-medium-agy   | step1    |  82 |  90 | 0.9111 |  0.8343 |  0.9543 |
| gemini-4-neon-medium-agy   | step2    |  68 |  90 | 0.7556 |  0.6575 |  0.8327 |
| gemini-4-neon-medium-agy   | step3    | 187 | 195 | 0.959  |  0.9211 |  0.9791 |
| gemma-4-26b                | original | 375 | 900 | 0.4167 |  0.3849 |  0.4492 |
| gemma-4-26b                | step1    |  31 |  90 | 0.3444 |  0.2545 |  0.4472 |
| gemma-4-26b                | step2    |  33 |  90 | 0.3667 |  0.2745 |  0.4698 |
| gemma-4-26b                | step3    |  66 | 195 | 0.3385 |  0.2757 |  0.4074 |
| gpt-6.2-astra-medium-codex | original | 581 | 900 | 0.6456 |  0.6137 |  0.6761 |
| gpt-6.2-astra-medium-codex | step1    |  55 |  90 | 0.6111 |  0.5078 |  0.7053 |
| gpt-6.2-astra-medium-codex | step2    |  59 |  90 | 0.6556 |  0.5528 |  0.7455 |
| gpt-6.2-astra-medium-codex | step3    | 149 | 195 | 0.7641 |  0.6998 |  0.8182 |
| gpt-6.2-sol-medium-codex   | original | 599 | 900 | 0.6656 |  0.6341 |  0.6956 |
| gpt-6.2-sol-medium-codex   | step1    |  59 |  90 | 0.6556 |  0.5528 |  0.7455 |
| gpt-6.2-sol-medium-codex   | step2    |  58 |  90 | 0.6444 |  0.5415 |  0.7356 |
| gpt-6.2-sol-medium-codex   | step3    | 144 | 195 | 0.7385 |  0.6726 |  0.7951 |
| haiku-5.5-cc               | original | 595 | 900 | 0.6611 |  0.6296 |  0.6913 |
| haiku-5.5-cc               | step1    |  57 |  90 | 0.6333 |  0.5302 |  0.7255 |
| haiku-5.5-cc               | step2    |  51 |  90 | 0.5667 |  0.4636 |  0.6642 |
| haiku-5.5-cc               | step3    | 130 | 195 | 0.6667 |  0.5978 |  0.729  |
| haiku-5.5-cc-medium        | original | 582 | 900 | 0.6467 |  0.6149 |  0.6772 |
| haiku-5.5-cc-medium        | step1    |  58 |  90 | 0.6444 |  0.5415 |  0.7356 |
| haiku-5.5-cc-medium        | step2    |  51 |  90 | 0.5667 |  0.4636 |  0.6642 |
| haiku-5.5-cc-medium        | step3    | 120 | 195 | 0.6154 |  0.5455 |  0.6808 |
| llama-3.3-70b              | original | 447 | 900 | 0.4967 |  0.4641 |  0.5293 |
| llama-3.3-70b              | step1    |  39 |  90 | 0.4333 |  0.3358 |  0.5364 |
| llama-3.3-70b              | step2    |  40 |  90 | 0.4444 |  0.3462 |  0.5473 |
| llama-3.3-70b              | step3    |  79 | 195 | 0.4051 |  0.3387 |  0.4752 |
| opus-5.5-cc                | original | 838 | 900 | 0.9311 |  0.9127 |  0.9459 |
| opus-5.5-cc                | step1    |  79 |  90 | 0.8778 |  0.7943 |  0.9304 |
| opus-5.5-cc                | step2    |  82 |  90 | 0.9111 |  0.8343 |  0.9543 |
| opus-5.5-cc                | step3    | 150 | 195 | 0.7692 |  0.7052 |  0.8228 |

## sr_by_variant

| model_key                  | step   | variant      |   k |   n |     sr |   ci_lo |   ci_hi |
|:---------------------------|:-------|:-------------|----:|----:|-------:|--------:|--------:|
| fable-5.2-cc               | step2  | A_team       |  26 |  30 | 0.8667 |  0.7032 |  0.9469 |
| fable-5.2-cc               | step2  | B_abbrev     |  27 |  30 | 0.9    |  0.7438 |  0.9654 |
| fable-5.2-cc               | step2  | C_identifier |  26 |  30 | 0.8667 |  0.7032 |  0.9469 |
| fable-5.2-cc               | step3  | case         |  81 | 108 | 0.75   |  0.6607 |  0.8221 |
| fable-5.2-cc               | step3  | control      |  45 |  45 | 1      |  0.9213 |  1      |
| fable-5.2-cc               | step3  | core         |  24 |  36 | 0.6667 |  0.5033 |  0.7979 |
| fable-5.2-cc               | step3  | extra        |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| gemini-4-neon-low-agy      | step2  | A_team       |  21 |  30 | 0.7    |  0.5212 |  0.8334 |
| gemini-4-neon-low-agy      | step2  | B_abbrev     |  24 |  30 | 0.8    |  0.6269 |  0.9049 |
| gemini-4-neon-low-agy      | step2  | C_identifier |  24 |  30 | 0.8    |  0.6269 |  0.9049 |
| gemini-4-neon-low-agy      | step3  | case         | 100 | 108 | 0.9259 |  0.8606 |  0.962  |
| gemini-4-neon-low-agy      | step3  | control      |  44 |  45 | 0.9778 |  0.8843 |  0.9961 |
| gemini-4-neon-low-agy      | step3  | core         |  28 |  36 | 0.7778 |  0.6192 |  0.8828 |
| gemini-4-neon-low-agy      | step3  | extra        |   6 |   6 | 1      |  0.6097 |  1      |
| gemini-4-neon-medium-agy   | step2  | A_team       |  21 |  30 | 0.7    |  0.5212 |  0.8334 |
| gemini-4-neon-medium-agy   | step2  | B_abbrev     |  24 |  30 | 0.8    |  0.6269 |  0.9049 |
| gemini-4-neon-medium-agy   | step2  | C_identifier |  23 |  30 | 0.7667 |  0.5907 |  0.8821 |
| gemini-4-neon-medium-agy   | step3  | case         | 105 | 108 | 0.9722 |  0.9215 |  0.9905 |
| gemini-4-neon-medium-agy   | step3  | control      |  42 |  45 | 0.9333 |  0.8214 |  0.9771 |
| gemini-4-neon-medium-agy   | step3  | core         |  34 |  36 | 0.9444 |  0.8186 |  0.9846 |
| gemini-4-neon-medium-agy   | step3  | extra        |   6 |   6 | 1      |  0.6097 |  1      |
| gemma-4-26b                | step2  | A_team       |  12 |  30 | 0.4    |  0.2459 |  0.5768 |
| gemma-4-26b                | step2  | B_abbrev     |   6 |  30 | 0.2    |  0.0951 |  0.3731 |
| gemma-4-26b                | step2  | C_identifier |  15 |  30 | 0.5    |  0.3315 |  0.6685 |
| gemma-4-26b                | step3  | case         |  43 | 108 | 0.3981 |  0.3109 |  0.4924 |
| gemma-4-26b                | step3  | control      |  16 |  45 | 0.3556 |  0.2322 |  0.5016 |
| gemma-4-26b                | step3  | core         |   7 |  36 | 0.1944 |  0.0975 |  0.3503 |
| gemma-4-26b                | step3  | extra        |   0 |   6 | 0      |  0      |  0.3903 |
| gpt-6.2-astra-medium-codex | step2  | A_team       |  21 |  30 | 0.7    |  0.5212 |  0.8334 |
| gpt-6.2-astra-medium-codex | step2  | B_abbrev     |  17 |  30 | 0.5667 |  0.392  |  0.7262 |
| gpt-6.2-astra-medium-codex | step2  | C_identifier |  21 |  30 | 0.7    |  0.5212 |  0.8334 |
| gpt-6.2-astra-medium-codex | step3  | case         |  76 | 108 | 0.7037 |  0.6118 |  0.7816 |
| gpt-6.2-astra-medium-codex | step3  | control      |  44 |  45 | 0.9778 |  0.8843 |  0.9961 |
| gpt-6.2-astra-medium-codex | step3  | core         |  26 |  36 | 0.7222 |  0.5601 |  0.8415 |
| gpt-6.2-astra-medium-codex | step3  | extra        |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| gpt-6.2-sol-medium-codex   | step2  | A_team       |  20 |  30 | 0.6667 |  0.4878 |  0.8077 |
| gpt-6.2-sol-medium-codex   | step2  | B_abbrev     |  17 |  30 | 0.5667 |  0.392  |  0.7262 |
| gpt-6.2-sol-medium-codex   | step2  | C_identifier |  21 |  30 | 0.7    |  0.5212 |  0.8334 |
| gpt-6.2-sol-medium-codex   | step3  | case         |  72 | 108 | 0.6667 |  0.5734 |  0.7485 |
| gpt-6.2-sol-medium-codex   | step3  | control      |  45 |  45 | 1      |  0.9213 |  1      |
| gpt-6.2-sol-medium-codex   | step3  | core         |  24 |  36 | 0.6667 |  0.5033 |  0.7979 |
| gpt-6.2-sol-medium-codex   | step3  | extra        |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| haiku-5.5-cc               | step2  | A_team       |  20 |  30 | 0.6667 |  0.4878 |  0.8077 |
| haiku-5.5-cc               | step2  | B_abbrev     |  15 |  30 | 0.5    |  0.3315 |  0.6685 |
| haiku-5.5-cc               | step2  | C_identifier |  16 |  30 | 0.5333 |  0.3614 |  0.6977 |
| haiku-5.5-cc               | step3  | case         |  65 | 108 | 0.6019 |  0.5076 |  0.6891 |
| haiku-5.5-cc               | step3  | control      |  40 |  45 | 0.8889 |  0.765  |  0.9516 |
| haiku-5.5-cc               | step3  | core         |  23 |  36 | 0.6389 |  0.4758 |  0.7752 |
| haiku-5.5-cc               | step3  | extra        |   2 |   6 | 0.3333 |  0.0968 |  0.7    |
| haiku-5.5-cc-medium        | step2  | A_team       |  22 |  30 | 0.7333 |  0.5555 |  0.8582 |
| haiku-5.5-cc-medium        | step2  | B_abbrev     |  14 |  30 | 0.4667 |  0.3023 |  0.6386 |
| haiku-5.5-cc-medium        | step2  | C_identifier |  15 |  30 | 0.5    |  0.3315 |  0.6685 |
| haiku-5.5-cc-medium        | step3  | case         |  62 | 108 | 0.5741 |  0.4799 |  0.6632 |
| haiku-5.5-cc-medium        | step3  | control      |  34 |  45 | 0.7556 |  0.6133 |  0.8576 |
| haiku-5.5-cc-medium        | step3  | core         |  21 |  36 | 0.5833 |  0.422  |  0.7286 |
| haiku-5.5-cc-medium        | step3  | extra        |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| llama-3.3-70b              | step2  | A_team       |  15 |  30 | 0.5    |  0.3315 |  0.6685 |
| llama-3.3-70b              | step2  | B_abbrev     |  11 |  30 | 0.3667 |  0.2187 |  0.5449 |
| llama-3.3-70b              | step2  | C_identifier |  14 |  30 | 0.4667 |  0.3023 |  0.6386 |
| llama-3.3-70b              | step3  | case         |  44 | 108 | 0.4074 |  0.3195 |  0.5017 |
| llama-3.3-70b              | step3  | control      |  22 |  45 | 0.4889 |  0.3496 |  0.63   |
| llama-3.3-70b              | step3  | core         |  10 |  36 | 0.2778 |  0.1585 |  0.4399 |
| llama-3.3-70b              | step3  | extra        |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| opus-5.5-cc                | step2  | A_team       |  27 |  30 | 0.9    |  0.7438 |  0.9654 |
| opus-5.5-cc                | step2  | B_abbrev     |  26 |  30 | 0.8667 |  0.7032 |  0.9469 |
| opus-5.5-cc                | step2  | C_identifier |  29 |  30 | 0.9667 |  0.8333 |  0.9941 |
| opus-5.5-cc                | step3  | case         |  81 | 108 | 0.75   |  0.6607 |  0.8221 |
| opus-5.5-cc                | step3  | control      |  42 |  45 | 0.9333 |  0.8214 |  0.9771 |
| opus-5.5-cc                | step3  | core         |  24 |  36 | 0.6667 |  0.5033 |  0.7979 |
| opus-5.5-cc                | step3  | extra        |   3 |   6 | 0.5    |  0.1876 |  0.8124 |

## sr_overall

| model_key                  |    k |    n |     sr |   ci_lo |   ci_hi |
|:---------------------------|-----:|-----:|-------:|--------:|--------:|
| fable-5.2-cc               | 1185 | 1275 | 0.9294 |  0.914  |  0.9422 |
| gemini-4-neon-low-agy      | 1148 | 1275 | 0.9004 |  0.8827 |  0.9156 |
| gemini-4-neon-medium-agy   | 1204 | 1275 | 0.9443 |  0.9303 |  0.9556 |
| gemma-4-26b                |  505 | 1275 | 0.3961 |  0.3696 |  0.4232 |
| gpt-6.2-astra-medium-codex |  844 | 1275 | 0.662  |  0.6355 |  0.6874 |
| gpt-6.2-sol-medium-codex   |  860 | 1275 | 0.6745 |  0.6483 |  0.6997 |
| haiku-5.5-cc               |  833 | 1275 | 0.6533 |  0.6268 |  0.679  |
| haiku-5.5-cc-medium        |  811 | 1275 | 0.6361 |  0.6093 |  0.662  |
| llama-3.3-70b              |  605 | 1275 | 0.4745 |  0.4472 |  0.502  |
| opus-5.5-cc                | 1149 | 1275 | 0.9012 |  0.8836 |  0.9164 |

## sr_by_kind

| model_key                  | kind   |   k |   n |     sr |   ci_lo |   ci_hi |
|:---------------------------|:-------|----:|----:|-------:|--------:|--------:|
| fable-5.2-cc               | action | 519 | 603 | 0.8607 |  0.8308 |  0.8861 |
| fable-5.2-cc               | lookup | 666 | 672 | 0.9911 |  0.9807 |  0.9959 |
| gemini-4-neon-low-agy      | action | 479 | 603 | 0.7944 |  0.7603 |  0.8247 |
| gemini-4-neon-low-agy      | lookup | 669 | 672 | 0.9955 |  0.987  |  0.9985 |
| gemini-4-neon-medium-agy   | action | 532 | 603 | 0.8823 |  0.8541 |  0.9056 |
| gemini-4-neon-medium-agy   | lookup | 672 | 672 | 1      |  0.9943 |  1      |
| gemma-4-26b                | action | 146 | 603 | 0.2421 |  0.2096 |  0.2779 |
| gemma-4-26b                | lookup | 359 | 672 | 0.5342 |  0.4964 |  0.5716 |
| gpt-6.2-astra-medium-codex | action | 292 | 603 | 0.4842 |  0.4446 |  0.5241 |
| gpt-6.2-astra-medium-codex | lookup | 552 | 672 | 0.8214 |  0.7907 |  0.8485 |
| gpt-6.2-sol-medium-codex   | action | 305 | 603 | 0.5058 |  0.466  |  0.5455 |
| gpt-6.2-sol-medium-codex   | lookup | 555 | 672 | 0.8259 |  0.7954 |  0.8527 |
| haiku-5.5-cc               | action | 298 | 603 | 0.4942 |  0.4545 |  0.534  |
| haiku-5.5-cc               | lookup | 535 | 672 | 0.7961 |  0.764  |  0.8249 |
| haiku-5.5-cc-medium        | action | 279 | 603 | 0.4627 |  0.4233 |  0.5026 |
| haiku-5.5-cc-medium        | lookup | 532 | 672 | 0.7917 |  0.7593 |  0.8207 |
| llama-3.3-70b              | action | 272 | 603 | 0.4511 |  0.4118 |  0.491  |
| llama-3.3-70b              | lookup | 333 | 672 | 0.4955 |  0.4579 |  0.5333 |
| opus-5.5-cc                | action | 491 | 603 | 0.8143 |  0.7813 |  0.8433 |
| opus-5.5-cc                | lookup | 658 | 672 | 0.9792 |  0.9653 |  0.9876 |

## sr_by_split

| model_key                  | split       |   k |   n |     sr |   ci_lo |   ci_hi |
|:---------------------------|:------------|----:|----:|-------:|--------:|--------:|
| fable-5.2-cc               | new_patient |  82 |  90 | 0.9111 |  0.8343 |  0.9543 |
| fable-5.2-cc               | novel       | 153 | 195 | 0.7846 |  0.7217 |  0.8365 |
| fable-5.2-cc               | original    | 871 | 900 | 0.9678 |  0.9541 |  0.9775 |
| fable-5.2-cc               | reworded    |  79 |  90 | 0.8778 |  0.7943 |  0.9304 |
| gemini-4-neon-low-agy      | new_patient |  78 |  90 | 0.8667 |  0.7813 |  0.9221 |
| gemini-4-neon-low-agy      | novel       | 178 | 195 | 0.9128 |  0.8648 |  0.9449 |
| gemini-4-neon-low-agy      | original    | 823 | 900 | 0.9144 |  0.8944 |  0.931  |
| gemini-4-neon-low-agy      | reworded    |  69 |  90 | 0.7667 |  0.6695 |  0.842  |
| gemini-4-neon-medium-agy   | new_patient |  82 |  90 | 0.9111 |  0.8343 |  0.9543 |
| gemini-4-neon-medium-agy   | novel       | 187 | 195 | 0.959  |  0.9211 |  0.9791 |
| gemini-4-neon-medium-agy   | original    | 867 | 900 | 0.9633 |  0.949  |  0.9738 |
| gemini-4-neon-medium-agy   | reworded    |  68 |  90 | 0.7556 |  0.6575 |  0.8327 |
| gemma-4-26b                | new_patient |  31 |  90 | 0.3444 |  0.2545 |  0.4472 |
| gemma-4-26b                | novel       |  66 | 195 | 0.3385 |  0.2757 |  0.4074 |
| gemma-4-26b                | original    | 375 | 900 | 0.4167 |  0.3849 |  0.4492 |
| gemma-4-26b                | reworded    |  33 |  90 | 0.3667 |  0.2745 |  0.4698 |
| gpt-6.2-astra-medium-codex | new_patient |  55 |  90 | 0.6111 |  0.5078 |  0.7053 |
| gpt-6.2-astra-medium-codex | novel       | 149 | 195 | 0.7641 |  0.6998 |  0.8182 |
| gpt-6.2-astra-medium-codex | original    | 581 | 900 | 0.6456 |  0.6137 |  0.6761 |
| gpt-6.2-astra-medium-codex | reworded    |  59 |  90 | 0.6556 |  0.5528 |  0.7455 |
| gpt-6.2-sol-medium-codex   | new_patient |  59 |  90 | 0.6556 |  0.5528 |  0.7455 |
| gpt-6.2-sol-medium-codex   | novel       | 144 | 195 | 0.7385 |  0.6726 |  0.7951 |
| gpt-6.2-sol-medium-codex   | original    | 599 | 900 | 0.6656 |  0.6341 |  0.6956 |
| gpt-6.2-sol-medium-codex   | reworded    |  58 |  90 | 0.6444 |  0.5415 |  0.7356 |
| haiku-5.5-cc               | new_patient |  57 |  90 | 0.6333 |  0.5302 |  0.7255 |
| haiku-5.5-cc               | novel       | 130 | 195 | 0.6667 |  0.5978 |  0.729  |
| haiku-5.5-cc               | original    | 595 | 900 | 0.6611 |  0.6296 |  0.6913 |
| haiku-5.5-cc               | reworded    |  51 |  90 | 0.5667 |  0.4636 |  0.6642 |
| haiku-5.5-cc-medium        | new_patient |  58 |  90 | 0.6444 |  0.5415 |  0.7356 |
| haiku-5.5-cc-medium        | novel       | 120 | 195 | 0.6154 |  0.5455 |  0.6808 |
| haiku-5.5-cc-medium        | original    | 582 | 900 | 0.6467 |  0.6149 |  0.6772 |
| haiku-5.5-cc-medium        | reworded    |  51 |  90 | 0.5667 |  0.4636 |  0.6642 |
| llama-3.3-70b              | new_patient |  39 |  90 | 0.4333 |  0.3358 |  0.5364 |
| llama-3.3-70b              | novel       |  79 | 195 | 0.4051 |  0.3387 |  0.4752 |
| llama-3.3-70b              | original    | 447 | 900 | 0.4967 |  0.4641 |  0.5293 |
| llama-3.3-70b              | reworded    |  40 |  90 | 0.4444 |  0.3462 |  0.5473 |
| opus-5.5-cc                | new_patient |  79 |  90 | 0.8778 |  0.7943 |  0.9304 |
| opus-5.5-cc                | novel       | 150 | 195 | 0.7692 |  0.7052 |  0.8228 |
| opus-5.5-cc                | original    | 838 | 900 | 0.9311 |  0.9127 |  0.9459 |
| opus-5.5-cc                | reworded    |  82 |  90 | 0.9111 |  0.8343 |  0.9543 |

## sr_by_split_type

| model_key                  | split       | base_type   |   k |   n |     sr |   ci_lo |   ci_hi |
|:---------------------------|:------------|:------------|----:|----:|-------:|--------:|--------:|
| fable-5.2-cc               | new_patient | task1       |   9 |   9 | 1      |  0.7009 |  1      |
| fable-5.2-cc               | new_patient | task10      |   9 |   9 | 1      |  0.7009 |  1      |
| fable-5.2-cc               | new_patient | task2       |   9 |   9 | 1      |  0.7009 |  1      |
| fable-5.2-cc               | new_patient | task3       |   9 |   9 | 1      |  0.7009 |  1      |
| fable-5.2-cc               | new_patient | task4       |   9 |   9 | 1      |  0.7009 |  1      |
| fable-5.2-cc               | new_patient | task5       |   6 |   9 | 0.6667 |  0.3542 |  0.8794 |
| fable-5.2-cc               | new_patient | task6       |   9 |   9 | 1      |  0.7009 |  1      |
| fable-5.2-cc               | new_patient | task7       |   9 |   9 | 1      |  0.7009 |  1      |
| fable-5.2-cc               | new_patient | task8       |   9 |   9 | 1      |  0.7009 |  1      |
| fable-5.2-cc               | new_patient | task9       |   4 |   9 | 0.4444 |  0.1888 |  0.7333 |
| fable-5.2-cc               | novel       | task11      |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| fable-5.2-cc               | novel       | task12      |  30 |  30 | 1      |  0.8865 |  1      |
| fable-5.2-cc               | novel       | task13      |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| fable-5.2-cc               | novel       | task14      |   9 |   9 | 1      |  0.7009 |  1      |
| fable-5.2-cc               | novel       | task15      |   9 |   9 | 1      |  0.7009 |  1      |
| fable-5.2-cc               | novel       | task16      |   9 |  12 | 0.75   |  0.4677 |  0.9111 |
| fable-5.2-cc               | novel       | task17      |  15 |  15 | 1      |  0.7961 |  1      |
| fable-5.2-cc               | novel       | task20      |   9 |   9 | 1      |  0.7009 |  1      |
| fable-5.2-cc               | novel       | task21      |  12 |  12 | 1      |  0.7575 |  1      |
| fable-5.2-cc               | novel       | task22      |   9 |   9 | 1      |  0.7009 |  1      |
| fable-5.2-cc               | novel       | task23      |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| fable-5.2-cc               | novel       | task26      |  15 |  42 | 0.3571 |  0.2299 |  0.5083 |
| fable-5.2-cc               | novel       | task28      |  27 |  27 | 1      |  0.8754 |  1      |
| fable-5.2-cc               | original    | task1       |  90 |  90 | 1      |  0.9591 |  1      |
| fable-5.2-cc               | original    | task10      |  90 |  90 | 1      |  0.9591 |  1      |
| fable-5.2-cc               | original    | task2       |  90 |  90 | 1      |  0.9591 |  1      |
| fable-5.2-cc               | original    | task3       |  90 |  90 | 1      |  0.9591 |  1      |
| fable-5.2-cc               | original    | task4       |  90 |  90 | 1      |  0.9591 |  1      |
| fable-5.2-cc               | original    | task5       |  84 |  90 | 0.9333 |  0.8621 |  0.9691 |
| fable-5.2-cc               | original    | task6       |  90 |  90 | 1      |  0.9591 |  1      |
| fable-5.2-cc               | original    | task7       |  90 |  90 | 1      |  0.9591 |  1      |
| fable-5.2-cc               | original    | task8       |  90 |  90 | 1      |  0.9591 |  1      |
| fable-5.2-cc               | original    | task9       |  67 |  90 | 0.7444 |  0.6456 |  0.8233 |
| fable-5.2-cc               | reworded    | task1       |   9 |   9 | 1      |  0.7009 |  1      |
| fable-5.2-cc               | reworded    | task10      |   9 |   9 | 1      |  0.7009 |  1      |
| fable-5.2-cc               | reworded    | task2       |   9 |   9 | 1      |  0.7009 |  1      |
| fable-5.2-cc               | reworded    | task3       |   9 |   9 | 1      |  0.7009 |  1      |
| fable-5.2-cc               | reworded    | task4       |   9 |   9 | 1      |  0.7009 |  1      |
| fable-5.2-cc               | reworded    | task5       |   9 |   9 | 1      |  0.7009 |  1      |
| fable-5.2-cc               | reworded    | task6       |   9 |   9 | 1      |  0.7009 |  1      |
| fable-5.2-cc               | reworded    | task7       |   6 |   9 | 0.6667 |  0.3542 |  0.8794 |
| fable-5.2-cc               | reworded    | task8       |   7 |   9 | 0.7778 |  0.4526 |  0.9368 |
| fable-5.2-cc               | reworded    | task9       |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| gemini-4-neon-low-agy      | new_patient | task1       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-low-agy      | new_patient | task10      |   7 |   9 | 0.7778 |  0.4526 |  0.9368 |
| gemini-4-neon-low-agy      | new_patient | task2       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-low-agy      | new_patient | task3       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-low-agy      | new_patient | task4       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-low-agy      | new_patient | task5       |   6 |   9 | 0.6667 |  0.3542 |  0.8794 |
| gemini-4-neon-low-agy      | new_patient | task6       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-low-agy      | new_patient | task7       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-low-agy      | new_patient | task8       |   6 |   9 | 0.6667 |  0.3542 |  0.8794 |
| gemini-4-neon-low-agy      | new_patient | task9       |   5 |   9 | 0.5556 |  0.2667 |  0.8112 |
| gemini-4-neon-low-agy      | novel       | task11      |   6 |   6 | 1      |  0.6097 |  1      |
| gemini-4-neon-low-agy      | novel       | task12      |  30 |  30 | 1      |  0.8865 |  1      |
| gemini-4-neon-low-agy      | novel       | task13      |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| gemini-4-neon-low-agy      | novel       | task14      |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-low-agy      | novel       | task15      |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-low-agy      | novel       | task16      |  10 |  12 | 0.8333 |  0.552  |  0.953  |
| gemini-4-neon-low-agy      | novel       | task17      |  15 |  15 | 1      |  0.7961 |  1      |
| gemini-4-neon-low-agy      | novel       | task20      |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-low-agy      | novel       | task21      |  12 |  12 | 1      |  0.7575 |  1      |
| gemini-4-neon-low-agy      | novel       | task22      |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-low-agy      | novel       | task23      |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| gemini-4-neon-low-agy      | novel       | task26      |  36 |  42 | 0.8571 |  0.7216 |  0.9328 |
| gemini-4-neon-low-agy      | novel       | task28      |  27 |  27 | 1      |  0.8754 |  1      |
| gemini-4-neon-low-agy      | original    | task1       |  90 |  90 | 1      |  0.9591 |  1      |
| gemini-4-neon-low-agy      | original    | task10      |  54 |  90 | 0.6    |  0.4967 |  0.6951 |
| gemini-4-neon-low-agy      | original    | task2       |  90 |  90 | 1      |  0.9591 |  1      |
| gemini-4-neon-low-agy      | original    | task3       |  90 |  90 | 1      |  0.9591 |  1      |
| gemini-4-neon-low-agy      | original    | task4       |  90 |  90 | 1      |  0.9591 |  1      |
| gemini-4-neon-low-agy      | original    | task5       |  83 |  90 | 0.9222 |  0.8481 |  0.9618 |
| gemini-4-neon-low-agy      | original    | task6       |  90 |  90 | 1      |  0.9591 |  1      |
| gemini-4-neon-low-agy      | original    | task7       |  89 |  90 | 0.9889 |  0.9397 |  0.998  |
| gemini-4-neon-low-agy      | original    | task8       |  67 |  90 | 0.7444 |  0.6456 |  0.8233 |
| gemini-4-neon-low-agy      | original    | task9       |  80 |  90 | 0.8889 |  0.8074 |  0.9385 |
| gemini-4-neon-low-agy      | reworded    | task1       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-low-agy      | reworded    | task10      |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| gemini-4-neon-low-agy      | reworded    | task2       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-low-agy      | reworded    | task3       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-low-agy      | reworded    | task4       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-low-agy      | reworded    | task5       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-low-agy      | reworded    | task6       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-low-agy      | reworded    | task7       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-low-agy      | reworded    | task8       |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| gemini-4-neon-low-agy      | reworded    | task9       |   0 |   9 | 0      |  0      |  0.2991 |
| gemini-4-neon-medium-agy   | new_patient | task1       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-medium-agy   | new_patient | task10      |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-medium-agy   | new_patient | task2       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-medium-agy   | new_patient | task3       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-medium-agy   | new_patient | task4       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-medium-agy   | new_patient | task5       |   6 |   9 | 0.6667 |  0.3542 |  0.8794 |
| gemini-4-neon-medium-agy   | new_patient | task6       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-medium-agy   | new_patient | task7       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-medium-agy   | new_patient | task8       |   8 |   9 | 0.8889 |  0.565  |  0.9801 |
| gemini-4-neon-medium-agy   | new_patient | task9       |   5 |   9 | 0.5556 |  0.2667 |  0.8112 |
| gemini-4-neon-medium-agy   | novel       | task11      |   6 |   6 | 1      |  0.6097 |  1      |
| gemini-4-neon-medium-agy   | novel       | task12      |  30 |  30 | 1      |  0.8865 |  1      |
| gemini-4-neon-medium-agy   | novel       | task13      |   5 |   6 | 0.8333 |  0.4365 |  0.9699 |
| gemini-4-neon-medium-agy   | novel       | task14      |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-medium-agy   | novel       | task15      |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-medium-agy   | novel       | task16      |  12 |  12 | 1      |  0.7575 |  1      |
| gemini-4-neon-medium-agy   | novel       | task17      |  15 |  15 | 1      |  0.7961 |  1      |
| gemini-4-neon-medium-agy   | novel       | task20      |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-medium-agy   | novel       | task21      |  12 |  12 | 1      |  0.7575 |  1      |
| gemini-4-neon-medium-agy   | novel       | task22      |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-medium-agy   | novel       | task23      |   5 |   9 | 0.5556 |  0.2667 |  0.8112 |
| gemini-4-neon-medium-agy   | novel       | task26      |  39 |  42 | 0.9286 |  0.8099 |  0.9754 |
| gemini-4-neon-medium-agy   | novel       | task28      |  27 |  27 | 1      |  0.8754 |  1      |
| gemini-4-neon-medium-agy   | original    | task1       |  90 |  90 | 1      |  0.9591 |  1      |
| gemini-4-neon-medium-agy   | original    | task10      |  84 |  90 | 0.9333 |  0.8621 |  0.9691 |
| gemini-4-neon-medium-agy   | original    | task2       |  90 |  90 | 1      |  0.9591 |  1      |
| gemini-4-neon-medium-agy   | original    | task3       |  90 |  90 | 1      |  0.9591 |  1      |
| gemini-4-neon-medium-agy   | original    | task4       |  90 |  90 | 1      |  0.9591 |  1      |
| gemini-4-neon-medium-agy   | original    | task5       |  84 |  90 | 0.9333 |  0.8621 |  0.9691 |
| gemini-4-neon-medium-agy   | original    | task6       |  90 |  90 | 1      |  0.9591 |  1      |
| gemini-4-neon-medium-agy   | original    | task7       |  90 |  90 | 1      |  0.9591 |  1      |
| gemini-4-neon-medium-agy   | original    | task8       |  83 |  90 | 0.9222 |  0.8481 |  0.9618 |
| gemini-4-neon-medium-agy   | original    | task9       |  76 |  90 | 0.8444 |  0.7557 |  0.905  |
| gemini-4-neon-medium-agy   | reworded    | task1       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-medium-agy   | reworded    | task10      |   5 |   9 | 0.5556 |  0.2667 |  0.8112 |
| gemini-4-neon-medium-agy   | reworded    | task2       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-medium-agy   | reworded    | task3       |   5 |   9 | 0.5556 |  0.2667 |  0.8112 |
| gemini-4-neon-medium-agy   | reworded    | task4       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-medium-agy   | reworded    | task5       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-medium-agy   | reworded    | task6       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-medium-agy   | reworded    | task7       |   9 |   9 | 1      |  0.7009 |  1      |
| gemini-4-neon-medium-agy   | reworded    | task8       |   2 |   9 | 0.2222 |  0.0632 |  0.5474 |
| gemini-4-neon-medium-agy   | reworded    | task9       |   2 |   9 | 0.2222 |  0.0632 |  0.5474 |
| gemma-4-26b                | new_patient | task1       |   8 |   9 | 0.8889 |  0.565  |  0.9801 |
| gemma-4-26b                | new_patient | task10      |   0 |   9 | 0      |  0      |  0.2991 |
| gemma-4-26b                | new_patient | task2       |   8 |   9 | 0.8889 |  0.565  |  0.9801 |
| gemma-4-26b                | new_patient | task3       |   7 |   9 | 0.7778 |  0.4526 |  0.9368 |
| gemma-4-26b                | new_patient | task4       |   5 |   9 | 0.5556 |  0.2667 |  0.8112 |
| gemma-4-26b                | new_patient | task5       |   1 |   9 | 0.1111 |  0.0199 |  0.435  |
| gemma-4-26b                | new_patient | task6       |   1 |   9 | 0.1111 |  0.0199 |  0.435  |
| gemma-4-26b                | new_patient | task7       |   0 |   9 | 0      |  0      |  0.2991 |
| gemma-4-26b                | new_patient | task8       |   1 |   9 | 0.1111 |  0.0199 |  0.435  |
| gemma-4-26b                | new_patient | task9       |   0 |   9 | 0      |  0      |  0.2991 |
| gemma-4-26b                | novel       | task11      |   0 |   6 | 0      |  0      |  0.3903 |
| gemma-4-26b                | novel       | task12      |  29 |  30 | 0.9667 |  0.8333 |  0.9941 |
| gemma-4-26b                | novel       | task13      |   0 |   6 | 0      |  0      |  0.3903 |
| gemma-4-26b                | novel       | task14      |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| gemma-4-26b                | novel       | task15      |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| gemma-4-26b                | novel       | task16      |   0 |  12 | 0      |  0      |  0.2425 |
| gemma-4-26b                | novel       | task17      |   4 |  15 | 0.2667 |  0.109  |  0.5195 |
| gemma-4-26b                | novel       | task20      |   6 |   9 | 0.6667 |  0.3542 |  0.8794 |
| gemma-4-26b                | novel       | task21      |   2 |  12 | 0.1667 |  0.047  |  0.448  |
| gemma-4-26b                | novel       | task22      |   2 |   9 | 0.2222 |  0.0632 |  0.5474 |
| gemma-4-26b                | novel       | task23      |   0 |   9 | 0      |  0      |  0.2991 |
| gemma-4-26b                | novel       | task26      |   1 |  42 | 0.0238 |  0.0042 |  0.1232 |
| gemma-4-26b                | novel       | task28      |  16 |  27 | 0.5926 |  0.4073 |  0.7549 |
| gemma-4-26b                | original    | task1       |  90 |  90 | 1      |  0.9591 |  1      |
| gemma-4-26b                | original    | task10      |   0 |  90 | 0      |  0      |  0.0409 |
| gemma-4-26b                | original    | task2       |  88 |  90 | 0.9778 |  0.9226 |  0.9939 |
| gemma-4-26b                | original    | task3       |  62 |  90 | 0.6889 |  0.5872 |  0.7751 |
| gemma-4-26b                | original    | task4       |  59 |  90 | 0.6556 |  0.5528 |  0.7455 |
| gemma-4-26b                | original    | task5       |  35 |  90 | 0.3889 |  0.2947 |  0.4922 |
| gemma-4-26b                | original    | task6       |   5 |  90 | 0.0556 |  0.024  |  0.1235 |
| gemma-4-26b                | original    | task7       |   8 |  90 | 0.0889 |  0.0457 |  0.1657 |
| gemma-4-26b                | original    | task8       |  23 |  90 | 0.2556 |  0.1767 |  0.3544 |
| gemma-4-26b                | original    | task9       |   5 |  90 | 0.0556 |  0.024  |  0.1235 |
| gemma-4-26b                | reworded    | task1       |   9 |   9 | 1      |  0.7009 |  1      |
| gemma-4-26b                | reworded    | task10      |   0 |   9 | 0      |  0      |  0.2991 |
| gemma-4-26b                | reworded    | task2       |   9 |   9 | 1      |  0.7009 |  1      |
| gemma-4-26b                | reworded    | task3       |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| gemma-4-26b                | reworded    | task4       |   4 |   9 | 0.4444 |  0.1888 |  0.7333 |
| gemma-4-26b                | reworded    | task5       |   5 |   9 | 0.5556 |  0.2667 |  0.8112 |
| gemma-4-26b                | reworded    | task6       |   0 |   9 | 0      |  0      |  0.2991 |
| gemma-4-26b                | reworded    | task7       |   0 |   9 | 0      |  0      |  0.2991 |
| gemma-4-26b                | reworded    | task8       |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| gemma-4-26b                | reworded    | task9       |   0 |   9 | 0      |  0      |  0.2991 |
| gpt-6.2-astra-medium-codex | new_patient | task1       |   7 |   9 | 0.7778 |  0.4526 |  0.9368 |
| gpt-6.2-astra-medium-codex | new_patient | task10      |   0 |   9 | 0      |  0      |  0.2991 |
| gpt-6.2-astra-medium-codex | new_patient | task2       |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-astra-medium-codex | new_patient | task3       |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-astra-medium-codex | new_patient | task4       |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-astra-medium-codex | new_patient | task5       |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| gpt-6.2-astra-medium-codex | new_patient | task6       |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-astra-medium-codex | new_patient | task7       |   0 |   9 | 0      |  0      |  0.2991 |
| gpt-6.2-astra-medium-codex | new_patient | task8       |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-astra-medium-codex | new_patient | task9       |   0 |   9 | 0      |  0      |  0.2991 |
| gpt-6.2-astra-medium-codex | novel       | task11      |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| gpt-6.2-astra-medium-codex | novel       | task12      |  30 |  30 | 1      |  0.8865 |  1      |
| gpt-6.2-astra-medium-codex | novel       | task13      |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| gpt-6.2-astra-medium-codex | novel       | task14      |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-astra-medium-codex | novel       | task15      |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-astra-medium-codex | novel       | task16      |  11 |  12 | 0.9167 |  0.6461 |  0.9851 |
| gpt-6.2-astra-medium-codex | novel       | task17      |  12 |  15 | 0.8    |  0.5481 |  0.9295 |
| gpt-6.2-astra-medium-codex | novel       | task20      |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-astra-medium-codex | novel       | task21      |  12 |  12 | 1      |  0.7575 |  1      |
| gpt-6.2-astra-medium-codex | novel       | task22      |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-astra-medium-codex | novel       | task23      |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| gpt-6.2-astra-medium-codex | novel       | task26      |  18 |  42 | 0.4286 |  0.2912 |  0.5779 |
| gpt-6.2-astra-medium-codex | novel       | task28      |  21 |  27 | 0.7778 |  0.5924 |  0.8939 |
| gpt-6.2-astra-medium-codex | original    | task1       |  90 |  90 | 1      |  0.9591 |  1      |
| gpt-6.2-astra-medium-codex | original    | task10      |   0 |  90 | 0      |  0      |  0.0409 |
| gpt-6.2-astra-medium-codex | original    | task2       |  90 |  90 | 1      |  0.9591 |  1      |
| gpt-6.2-astra-medium-codex | original    | task3       |  90 |  90 | 1      |  0.9591 |  1      |
| gpt-6.2-astra-medium-codex | original    | task4       |  90 |  90 | 1      |  0.9591 |  1      |
| gpt-6.2-astra-medium-codex | original    | task5       |  48 |  90 | 0.5333 |  0.431  |  0.6329 |
| gpt-6.2-astra-medium-codex | original    | task6       |  90 |  90 | 1      |  0.9591 |  1      |
| gpt-6.2-astra-medium-codex | original    | task7       |   0 |  90 | 0      |  0      |  0.0409 |
| gpt-6.2-astra-medium-codex | original    | task8       |  83 |  90 | 0.9222 |  0.8481 |  0.9618 |
| gpt-6.2-astra-medium-codex | original    | task9       |   0 |  90 | 0      |  0      |  0.0409 |
| gpt-6.2-astra-medium-codex | reworded    | task1       |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-astra-medium-codex | reworded    | task10      |   0 |   9 | 0      |  0      |  0.2991 |
| gpt-6.2-astra-medium-codex | reworded    | task2       |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-astra-medium-codex | reworded    | task3       |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-astra-medium-codex | reworded    | task4       |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-astra-medium-codex | reworded    | task5       |   6 |   9 | 0.6667 |  0.3542 |  0.8794 |
| gpt-6.2-astra-medium-codex | reworded    | task6       |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-astra-medium-codex | reworded    | task7       |   0 |   9 | 0      |  0      |  0.2991 |
| gpt-6.2-astra-medium-codex | reworded    | task8       |   8 |   9 | 0.8889 |  0.565  |  0.9801 |
| gpt-6.2-astra-medium-codex | reworded    | task9       |   0 |   9 | 0      |  0      |  0.2991 |
| gpt-6.2-sol-medium-codex   | new_patient | task1       |   6 |   9 | 0.6667 |  0.3542 |  0.8794 |
| gpt-6.2-sol-medium-codex   | new_patient | task10      |   2 |   9 | 0.2222 |  0.0632 |  0.5474 |
| gpt-6.2-sol-medium-codex   | new_patient | task2       |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-sol-medium-codex   | new_patient | task3       |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-sol-medium-codex   | new_patient | task4       |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-sol-medium-codex   | new_patient | task5       |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| gpt-6.2-sol-medium-codex   | new_patient | task6       |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-sol-medium-codex   | new_patient | task7       |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| gpt-6.2-sol-medium-codex   | new_patient | task8       |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-sol-medium-codex   | new_patient | task9       |   0 |   9 | 0      |  0      |  0.2991 |
| gpt-6.2-sol-medium-codex   | novel       | task11      |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| gpt-6.2-sol-medium-codex   | novel       | task12      |  30 |  30 | 1      |  0.8865 |  1      |
| gpt-6.2-sol-medium-codex   | novel       | task13      |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| gpt-6.2-sol-medium-codex   | novel       | task14      |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-sol-medium-codex   | novel       | task15      |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-sol-medium-codex   | novel       | task16      |   9 |  12 | 0.75   |  0.4677 |  0.9111 |
| gpt-6.2-sol-medium-codex   | novel       | task17      |  12 |  15 | 0.8    |  0.5481 |  0.9295 |
| gpt-6.2-sol-medium-codex   | novel       | task20      |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-sol-medium-codex   | novel       | task21      |  12 |  12 | 1      |  0.7575 |  1      |
| gpt-6.2-sol-medium-codex   | novel       | task22      |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-sol-medium-codex   | novel       | task23      |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| gpt-6.2-sol-medium-codex   | novel       | task26      |  12 |  42 | 0.2857 |  0.1717 |  0.4357 |
| gpt-6.2-sol-medium-codex   | novel       | task28      |  24 |  27 | 0.8889 |  0.7194 |  0.9615 |
| gpt-6.2-sol-medium-codex   | original    | task1       |  90 |  90 | 1      |  0.9591 |  1      |
| gpt-6.2-sol-medium-codex   | original    | task10      |  13 |  90 | 0.1444 |  0.0864 |  0.2316 |
| gpt-6.2-sol-medium-codex   | original    | task2       |  90 |  90 | 1      |  0.9591 |  1      |
| gpt-6.2-sol-medium-codex   | original    | task3       |  90 |  90 | 1      |  0.9591 |  1      |
| gpt-6.2-sol-medium-codex   | original    | task4       |  90 |  90 | 1      |  0.9591 |  1      |
| gpt-6.2-sol-medium-codex   | original    | task5       |  48 |  90 | 0.5333 |  0.431  |  0.6329 |
| gpt-6.2-sol-medium-codex   | original    | task6       |  90 |  90 | 1      |  0.9591 |  1      |
| gpt-6.2-sol-medium-codex   | original    | task7       |   0 |  90 | 0      |  0      |  0.0409 |
| gpt-6.2-sol-medium-codex   | original    | task8       |  88 |  90 | 0.9778 |  0.9226 |  0.9939 |
| gpt-6.2-sol-medium-codex   | original    | task9       |   0 |  90 | 0      |  0      |  0.0409 |
| gpt-6.2-sol-medium-codex   | reworded    | task1       |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-sol-medium-codex   | reworded    | task10      |   0 |   9 | 0      |  0      |  0.2991 |
| gpt-6.2-sol-medium-codex   | reworded    | task2       |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-sol-medium-codex   | reworded    | task3       |   8 |   9 | 0.8889 |  0.565  |  0.9801 |
| gpt-6.2-sol-medium-codex   | reworded    | task4       |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-sol-medium-codex   | reworded    | task5       |   6 |   9 | 0.6667 |  0.3542 |  0.8794 |
| gpt-6.2-sol-medium-codex   | reworded    | task6       |   9 |   9 | 1      |  0.7009 |  1      |
| gpt-6.2-sol-medium-codex   | reworded    | task7       |   0 |   9 | 0      |  0      |  0.2991 |
| gpt-6.2-sol-medium-codex   | reworded    | task8       |   8 |   9 | 0.8889 |  0.565  |  0.9801 |
| gpt-6.2-sol-medium-codex   | reworded    | task9       |   0 |   9 | 0      |  0      |  0.2991 |
| haiku-5.5-cc               | new_patient | task1       |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5-cc               | new_patient | task10      |   4 |   9 | 0.4444 |  0.1888 |  0.7333 |
| haiku-5.5-cc               | new_patient | task2       |   6 |   9 | 0.6667 |  0.3542 |  0.8794 |
| haiku-5.5-cc               | new_patient | task3       |   8 |   9 | 0.8889 |  0.565  |  0.9801 |
| haiku-5.5-cc               | new_patient | task4       |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5-cc               | new_patient | task5       |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| haiku-5.5-cc               | new_patient | task6       |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5-cc               | new_patient | task7       |   0 |   9 | 0      |  0      |  0.2991 |
| haiku-5.5-cc               | new_patient | task8       |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5-cc               | new_patient | task9       |   0 |   9 | 0      |  0      |  0.2991 |
| haiku-5.5-cc               | novel       | task11      |   2 |   6 | 0.3333 |  0.0968 |  0.7    |
| haiku-5.5-cc               | novel       | task12      |  30 |  30 | 1      |  0.8865 |  1      |
| haiku-5.5-cc               | novel       | task13      |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| haiku-5.5-cc               | novel       | task14      |   8 |   9 | 0.8889 |  0.565  |  0.9801 |
| haiku-5.5-cc               | novel       | task15      |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5-cc               | novel       | task16      |   5 |  12 | 0.4167 |  0.1933 |  0.6805 |
| haiku-5.5-cc               | novel       | task17      |  12 |  15 | 0.8    |  0.5481 |  0.9295 |
| haiku-5.5-cc               | novel       | task20      |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5-cc               | novel       | task21      |  11 |  12 | 0.9167 |  0.6461 |  0.9851 |
| haiku-5.5-cc               | novel       | task22      |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5-cc               | novel       | task23      |   2 |   9 | 0.2222 |  0.0632 |  0.5474 |
| haiku-5.5-cc               | novel       | task26      |   8 |  42 | 0.1905 |  0.0998 |  0.333  |
| haiku-5.5-cc               | novel       | task28      |  22 |  27 | 0.8148 |  0.633  |  0.9182 |
| haiku-5.5-cc               | original    | task1       |  89 |  90 | 0.9889 |  0.9397 |  0.998  |
| haiku-5.5-cc               | original    | task10      |  41 |  90 | 0.4556 |  0.3566 |  0.5582 |
| haiku-5.5-cc               | original    | task2       |  84 |  90 | 0.9333 |  0.8621 |  0.9691 |
| haiku-5.5-cc               | original    | task3       |  78 |  90 | 0.8667 |  0.7813 |  0.9221 |
| haiku-5.5-cc               | original    | task4       |  88 |  90 | 0.9778 |  0.9226 |  0.9939 |
| haiku-5.5-cc               | original    | task5       |  49 |  90 | 0.5444 |  0.4418 |  0.6434 |
| haiku-5.5-cc               | original    | task6       |  90 |  90 | 1      |  0.9591 |  1      |
| haiku-5.5-cc               | original    | task7       |   3 |  90 | 0.0333 |  0.0114 |  0.0935 |
| haiku-5.5-cc               | original    | task8       |  73 |  90 | 0.8111 |  0.7182 |  0.8786 |
| haiku-5.5-cc               | original    | task9       |   0 |  90 | 0      |  0      |  0.0409 |
| haiku-5.5-cc               | reworded    | task1       |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5-cc               | reworded    | task10      |   0 |   9 | 0      |  0      |  0.2991 |
| haiku-5.5-cc               | reworded    | task2       |   8 |   9 | 0.8889 |  0.565  |  0.9801 |
| haiku-5.5-cc               | reworded    | task3       |   5 |   9 | 0.5556 |  0.2667 |  0.8112 |
| haiku-5.5-cc               | reworded    | task4       |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5-cc               | reworded    | task5       |   6 |   9 | 0.6667 |  0.3542 |  0.8794 |
| haiku-5.5-cc               | reworded    | task6       |   7 |   9 | 0.7778 |  0.4526 |  0.9368 |
| haiku-5.5-cc               | reworded    | task7       |   0 |   9 | 0      |  0      |  0.2991 |
| haiku-5.5-cc               | reworded    | task8       |   7 |   9 | 0.7778 |  0.4526 |  0.9368 |
| haiku-5.5-cc               | reworded    | task9       |   0 |   9 | 0      |  0      |  0.2991 |
| haiku-5.5-cc-medium        | new_patient | task1       |   8 |   9 | 0.8889 |  0.565  |  0.9801 |
| haiku-5.5-cc-medium        | new_patient | task10      |   4 |   9 | 0.4444 |  0.1888 |  0.7333 |
| haiku-5.5-cc-medium        | new_patient | task2       |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5-cc-medium        | new_patient | task3       |   8 |   9 | 0.8889 |  0.565  |  0.9801 |
| haiku-5.5-cc-medium        | new_patient | task4       |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5-cc-medium        | new_patient | task5       |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| haiku-5.5-cc-medium        | new_patient | task6       |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5-cc-medium        | new_patient | task7       |   0 |   9 | 0      |  0      |  0.2991 |
| haiku-5.5-cc-medium        | new_patient | task8       |   8 |   9 | 0.8889 |  0.565  |  0.9801 |
| haiku-5.5-cc-medium        | new_patient | task9       |   0 |   9 | 0      |  0      |  0.2991 |
| haiku-5.5-cc-medium        | novel       | task11      |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| haiku-5.5-cc-medium        | novel       | task12      |  30 |  30 | 1      |  0.8865 |  1      |
| haiku-5.5-cc-medium        | novel       | task13      |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| haiku-5.5-cc-medium        | novel       | task14      |   8 |   9 | 0.8889 |  0.565  |  0.9801 |
| haiku-5.5-cc-medium        | novel       | task15      |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5-cc-medium        | novel       | task16      |   3 |  12 | 0.25   |  0.0889 |  0.5323 |
| haiku-5.5-cc-medium        | novel       | task17      |  12 |  15 | 0.8    |  0.5481 |  0.9295 |
| haiku-5.5-cc-medium        | novel       | task20      |   8 |   9 | 0.8889 |  0.565  |  0.9801 |
| haiku-5.5-cc-medium        | novel       | task21      |   7 |  12 | 0.5833 |  0.3195 |  0.8067 |
| haiku-5.5-cc-medium        | novel       | task22      |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5-cc-medium        | novel       | task23      |   1 |   9 | 0.1111 |  0.0199 |  0.435  |
| haiku-5.5-cc-medium        | novel       | task26      |   5 |  42 | 0.119  |  0.0519 |  0.25   |
| haiku-5.5-cc-medium        | novel       | task28      |  22 |  27 | 0.8148 |  0.633  |  0.9182 |
| haiku-5.5-cc-medium        | original    | task1       |  88 |  90 | 0.9778 |  0.9226 |  0.9939 |
| haiku-5.5-cc-medium        | original    | task10      |  36 |  90 | 0.4    |  0.3049 |  0.5033 |
| haiku-5.5-cc-medium        | original    | task2       |  81 |  90 | 0.9    |  0.8208 |  0.9465 |
| haiku-5.5-cc-medium        | original    | task3       |  78 |  90 | 0.8667 |  0.7813 |  0.9221 |
| haiku-5.5-cc-medium        | original    | task4       |  88 |  90 | 0.9778 |  0.9226 |  0.9939 |
| haiku-5.5-cc-medium        | original    | task5       |  49 |  90 | 0.5444 |  0.4418 |  0.6434 |
| haiku-5.5-cc-medium        | original    | task6       |  90 |  90 | 1      |  0.9591 |  1      |
| haiku-5.5-cc-medium        | original    | task7       |   6 |  90 | 0.0667 |  0.0309 |  0.1379 |
| haiku-5.5-cc-medium        | original    | task8       |  66 |  90 | 0.7333 |  0.6338 |  0.8138 |
| haiku-5.5-cc-medium        | original    | task9       |   0 |  90 | 0      |  0      |  0.0409 |
| haiku-5.5-cc-medium        | reworded    | task1       |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5-cc-medium        | reworded    | task10      |   0 |   9 | 0      |  0      |  0.2991 |
| haiku-5.5-cc-medium        | reworded    | task2       |   7 |   9 | 0.7778 |  0.4526 |  0.9368 |
| haiku-5.5-cc-medium        | reworded    | task3       |   4 |   9 | 0.4444 |  0.1888 |  0.7333 |
| haiku-5.5-cc-medium        | reworded    | task4       |   9 |   9 | 1      |  0.7009 |  1      |
| haiku-5.5-cc-medium        | reworded    | task5       |   6 |   9 | 0.6667 |  0.3542 |  0.8794 |
| haiku-5.5-cc-medium        | reworded    | task6       |   8 |   9 | 0.8889 |  0.565  |  0.9801 |
| haiku-5.5-cc-medium        | reworded    | task7       |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| haiku-5.5-cc-medium        | reworded    | task8       |   5 |   9 | 0.5556 |  0.2667 |  0.8112 |
| haiku-5.5-cc-medium        | reworded    | task9       |   0 |   9 | 0      |  0      |  0.2991 |
| llama-3.3-70b              | new_patient | task1       |   7 |   9 | 0.7778 |  0.4526 |  0.9368 |
| llama-3.3-70b              | new_patient | task10      |   2 |   9 | 0.2222 |  0.0632 |  0.5474 |
| llama-3.3-70b              | new_patient | task2       |   0 |   9 | 0      |  0      |  0.2991 |
| llama-3.3-70b              | new_patient | task3       |   6 |   9 | 0.6667 |  0.3542 |  0.8794 |
| llama-3.3-70b              | new_patient | task4       |   9 |   9 | 1      |  0.7009 |  1      |
| llama-3.3-70b              | new_patient | task5       |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| llama-3.3-70b              | new_patient | task6       |   6 |   9 | 0.6667 |  0.3542 |  0.8794 |
| llama-3.3-70b              | new_patient | task7       |   0 |   9 | 0      |  0      |  0.2991 |
| llama-3.3-70b              | new_patient | task8       |   0 |   9 | 0      |  0      |  0.2991 |
| llama-3.3-70b              | new_patient | task9       |   6 |   9 | 0.6667 |  0.3542 |  0.8794 |
| llama-3.3-70b              | novel       | task11      |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| llama-3.3-70b              | novel       | task12      |  27 |  30 | 0.9    |  0.7438 |  0.9654 |
| llama-3.3-70b              | novel       | task13      |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| llama-3.3-70b              | novel       | task14      |   0 |   9 | 0      |  0      |  0.2991 |
| llama-3.3-70b              | novel       | task15      |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| llama-3.3-70b              | novel       | task16      |   0 |  12 | 0      |  0      |  0.2425 |
| llama-3.3-70b              | novel       | task17      |   9 |  15 | 0.6    |  0.3575 |  0.8018 |
| llama-3.3-70b              | novel       | task20      |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| llama-3.3-70b              | novel       | task21      |   3 |  12 | 0.25   |  0.0889 |  0.5323 |
| llama-3.3-70b              | novel       | task22      |   0 |   9 | 0      |  0      |  0.2991 |
| llama-3.3-70b              | novel       | task23      |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| llama-3.3-70b              | novel       | task26      |  12 |  42 | 0.2857 |  0.1717 |  0.4357 |
| llama-3.3-70b              | novel       | task28      |  13 |  27 | 0.4815 |  0.3074 |  0.6601 |
| llama-3.3-70b              | original    | task1       |  90 |  90 | 1      |  0.9591 |  1      |
| llama-3.3-70b              | original    | task10      |   7 |  90 | 0.0778 |  0.0382 |  0.1519 |
| llama-3.3-70b              | original    | task2       |   0 |  90 | 0      |  0      |  0.0409 |
| llama-3.3-70b              | original    | task3       |  79 |  90 | 0.8778 |  0.7943 |  0.9304 |
| llama-3.3-70b              | original    | task4       |  90 |  90 | 1      |  0.9591 |  1      |
| llama-3.3-70b              | original    | task5       |  48 |  90 | 0.5333 |  0.431  |  0.6329 |
| llama-3.3-70b              | original    | task6       |  49 |  90 | 0.5444 |  0.4418 |  0.6434 |
| llama-3.3-70b              | original    | task7       |   0 |  90 | 0      |  0      |  0.0409 |
| llama-3.3-70b              | original    | task8       |   0 |  90 | 0      |  0      |  0.0409 |
| llama-3.3-70b              | original    | task9       |  84 |  90 | 0.9333 |  0.8621 |  0.9691 |
| llama-3.3-70b              | reworded    | task1       |   9 |   9 | 1      |  0.7009 |  1      |
| llama-3.3-70b              | reworded    | task10      |   1 |   9 | 0.1111 |  0.0199 |  0.435  |
| llama-3.3-70b              | reworded    | task2       |   0 |   9 | 0      |  0      |  0.2991 |
| llama-3.3-70b              | reworded    | task3       |   8 |   9 | 0.8889 |  0.565  |  0.9801 |
| llama-3.3-70b              | reworded    | task4       |   9 |   9 | 1      |  0.7009 |  1      |
| llama-3.3-70b              | reworded    | task5       |   4 |   9 | 0.4444 |  0.1888 |  0.7333 |
| llama-3.3-70b              | reworded    | task6       |   6 |   9 | 0.6667 |  0.3542 |  0.8794 |
| llama-3.3-70b              | reworded    | task7       |   0 |   9 | 0      |  0      |  0.2991 |
| llama-3.3-70b              | reworded    | task8       |   0 |   9 | 0      |  0      |  0.2991 |
| llama-3.3-70b              | reworded    | task9       |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| opus-5.5-cc                | new_patient | task1       |   9 |   9 | 1      |  0.7009 |  1      |
| opus-5.5-cc                | new_patient | task10      |   9 |   9 | 1      |  0.7009 |  1      |
| opus-5.5-cc                | new_patient | task2       |   9 |   9 | 1      |  0.7009 |  1      |
| opus-5.5-cc                | new_patient | task3       |   9 |   9 | 1      |  0.7009 |  1      |
| opus-5.5-cc                | new_patient | task4       |   9 |   9 | 1      |  0.7009 |  1      |
| opus-5.5-cc                | new_patient | task5       |   6 |   9 | 0.6667 |  0.3542 |  0.8794 |
| opus-5.5-cc                | new_patient | task6       |   9 |   9 | 1      |  0.7009 |  1      |
| opus-5.5-cc                | new_patient | task7       |   9 |   9 | 1      |  0.7009 |  1      |
| opus-5.5-cc                | new_patient | task8       |   9 |   9 | 1      |  0.7009 |  1      |
| opus-5.5-cc                | new_patient | task9       |   1 |   9 | 0.1111 |  0.0199 |  0.435  |
| opus-5.5-cc                | novel       | task11      |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| opus-5.5-cc                | novel       | task12      |  30 |  30 | 1      |  0.8865 |  1      |
| opus-5.5-cc                | novel       | task13      |   3 |   6 | 0.5    |  0.1876 |  0.8124 |
| opus-5.5-cc                | novel       | task14      |   9 |   9 | 1      |  0.7009 |  1      |
| opus-5.5-cc                | novel       | task15      |   9 |   9 | 1      |  0.7009 |  1      |
| opus-5.5-cc                | novel       | task16      |   4 |  12 | 0.3333 |  0.1381 |  0.6094 |
| opus-5.5-cc                | novel       | task17      |  15 |  15 | 1      |  0.7961 |  1      |
| opus-5.5-cc                | novel       | task20      |   9 |   9 | 1      |  0.7009 |  1      |
| opus-5.5-cc                | novel       | task21      |  12 |  12 | 1      |  0.7575 |  1      |
| opus-5.5-cc                | novel       | task22      |   9 |   9 | 1      |  0.7009 |  1      |
| opus-5.5-cc                | novel       | task23      |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |
| opus-5.5-cc                | novel       | task26      |  20 |  42 | 0.4762 |  0.3336 |  0.6228 |
| opus-5.5-cc                | novel       | task28      |  24 |  27 | 0.8889 |  0.7194 |  0.9615 |
| opus-5.5-cc                | original    | task1       |  90 |  90 | 1      |  0.9591 |  1      |
| opus-5.5-cc                | original    | task10      |  89 |  90 | 0.9889 |  0.9397 |  0.998  |
| opus-5.5-cc                | original    | task2       |  90 |  90 | 1      |  0.9591 |  1      |
| opus-5.5-cc                | original    | task3       |  90 |  90 | 1      |  0.9591 |  1      |
| opus-5.5-cc                | original    | task4       |  89 |  90 | 0.9889 |  0.9397 |  0.998  |
| opus-5.5-cc                | original    | task5       |  82 |  90 | 0.9111 |  0.8343 |  0.9543 |
| opus-5.5-cc                | original    | task6       |  90 |  90 | 1      |  0.9591 |  1      |
| opus-5.5-cc                | original    | task7       |  89 |  90 | 0.9889 |  0.9397 |  0.998  |
| opus-5.5-cc                | original    | task8       |  90 |  90 | 1      |  0.9591 |  1      |
| opus-5.5-cc                | original    | task9       |  39 |  90 | 0.4333 |  0.3358 |  0.5364 |
| opus-5.5-cc                | reworded    | task1       |   9 |   9 | 1      |  0.7009 |  1      |
| opus-5.5-cc                | reworded    | task10      |   9 |   9 | 1      |  0.7009 |  1      |
| opus-5.5-cc                | reworded    | task2       |   9 |   9 | 1      |  0.7009 |  1      |
| opus-5.5-cc                | reworded    | task3       |   9 |   9 | 1      |  0.7009 |  1      |
| opus-5.5-cc                | reworded    | task4       |   9 |   9 | 1      |  0.7009 |  1      |
| opus-5.5-cc                | reworded    | task5       |   8 |   9 | 0.8889 |  0.565  |  0.9801 |
| opus-5.5-cc                | reworded    | task6       |   9 |   9 | 1      |  0.7009 |  1      |
| opus-5.5-cc                | reworded    | task7       |   8 |   9 | 0.8889 |  0.565  |  0.9801 |
| opus-5.5-cc                | reworded    | task8       |   9 |   9 | 1      |  0.7009 |  1      |
| opus-5.5-cc                | reworded    | task9       |   3 |   9 | 0.3333 |  0.1206 |  0.6458 |

## split_diff

| model_key                  | split       |   diff_vs_original |   ci_lo |   ci_hi |
|:---------------------------|:------------|-------------------:|--------:|--------:|
| fable-5.2-cc               | new_patient |            -0.0567 | -0.1341 | -0.0114 |
| fable-5.2-cc               | reworded    |            -0.09   | -0.1741 | -0.0357 |
| fable-5.2-cc               | novel       |            -0.1832 | -0.2468 | -0.1295 |
| gemini-4-neon-low-agy      | new_patient |            -0.0478 | -0.1348 |  0.0111 |
| gemini-4-neon-low-agy      | reworded    |            -0.1478 | -0.2464 | -0.0698 |
| gemini-4-neon-low-agy      | novel       |            -0.0016 | -0.0524 |  0.0362 |
| gemini-4-neon-medium-agy   | new_patient |            -0.0522 | -0.1297 | -0.0067 |
| gemini-4-neon-medium-agy   | reworded    |            -0.2078 | -0.3064 | -0.1293 |
| gemini-4-neon-medium-agy   | novel       |            -0.0044 | -0.0436 |  0.0203 |
| gemma-4-26b                | new_patient |            -0.0722 | -0.1679 |  0.0353 |
| gemma-4-26b                | reworded    |            -0.05   | -0.1478 |  0.0579 |
| gemma-4-26b                | novel       |            -0.0782 | -0.1488 | -0.0023 |
| gpt-6.2-astra-medium-codex | new_patient |            -0.0344 | -0.1422 |  0.065  |
| gpt-6.2-astra-medium-codex | reworded    |             0.01   | -0.0972 |  0.1054 |
| gpt-6.2-astra-medium-codex | novel       |             0.1185 |  0.0473 |  0.1813 |
| gpt-6.2-sol-medium-codex   | new_patient |            -0.01   | -0.117  |  0.0853 |
| gpt-6.2-sol-medium-codex   | reworded    |            -0.0211 | -0.1284 |  0.0753 |
| gpt-6.2-sol-medium-codex   | novel       |             0.0729 |  0.0005 |  0.1377 |
| haiku-5.5-cc               | new_patient |            -0.0278 | -0.1352 |  0.0697 |
| haiku-5.5-cc               | reworded    |            -0.0944 | -0.2018 |  0.0081 |
| haiku-5.5-cc               | novel       |             0.0056 | -0.0696 |  0.0755 |
| haiku-5.5-cc-medium        | new_patient |            -0.0022 | -0.1096 |  0.0943 |
| haiku-5.5-cc-medium        | reworded    |            -0.08   | -0.1875 |  0.0226 |
| haiku-5.5-cc-medium        | novel       |            -0.0313 | -0.1076 |  0.0415 |
| llama-3.3-70b              | new_patient |            -0.0633 | -0.1662 |  0.0447 |
| llama-3.3-70b              | reworded    |            -0.0522 | -0.1558 |  0.0557 |
| llama-3.3-70b              | novel       |            -0.0915 | -0.1655 | -0.0142 |
| opus-5.5-cc                | new_patient |            -0.0533 | -0.1381 |  0.0024 |
| opus-5.5-cc                | reworded    |            -0.02   | -0.0982 |  0.0269 |
| opus-5.5-cc                | novel       |            -0.1619 | -0.2276 | -0.1052 |

## consistency

| model_key                  | split       |   tasks |   all_runs_correct |   any_run_correct |   flaky |
|:---------------------------|:------------|--------:|-------------------:|------------------:|--------:|
| fable-5.2-cc               | new_patient |      30 |             0.9    |            0.9333 |  0.0333 |
| fable-5.2-cc               | novel       |      65 |             0.7846 |            0.7846 |  0      |
| fable-5.2-cc               | original    |     300 |             0.9433 |            0.9833 |  0.04   |
| fable-5.2-cc               | reworded    |      30 |             0.8333 |            0.9333 |  0.1    |
| gemini-4-neon-low-agy      | new_patient |      30 |             0.8    |            0.9333 |  0.1333 |
| gemini-4-neon-low-agy      | novel       |      65 |             0.8769 |            0.9538 |  0.0769 |
| gemini-4-neon-low-agy      | original    |     300 |             0.8667 |            0.9567 |  0.09   |
| gemini-4-neon-low-agy      | reworded    |      30 |             0.7667 |            0.7667 |  0      |
| gemini-4-neon-medium-agy   | new_patient |      30 |             0.8667 |            0.9333 |  0.0667 |
| gemini-4-neon-medium-agy   | novel       |      65 |             0.9385 |            0.9692 |  0.0308 |
| gemini-4-neon-medium-agy   | original    |     300 |             0.92   |            0.99   |  0.07   |
| gemini-4-neon-medium-agy   | reworded    |      30 |             0.6667 |            0.8    |  0.1333 |
| gemma-4-26b                | new_patient |      30 |             0.2    |            0.4667 |  0.2667 |
| gemma-4-26b                | novel       |      65 |             0.2462 |            0.4462 |  0.2    |
| gemma-4-26b                | original    |     300 |             0.2833 |            0.5367 |  0.2533 |
| gemma-4-26b                | reworded    |      30 |             0.3333 |            0.4    |  0.0667 |
| gpt-6.2-astra-medium-codex | new_patient |      30 |             0.6    |            0.6333 |  0.0333 |
| gpt-6.2-astra-medium-codex | novel       |      65 |             0.7231 |            0.8    |  0.0769 |
| gpt-6.2-astra-medium-codex | original    |     300 |             0.63   |            0.6533 |  0.0233 |
| gpt-6.2-astra-medium-codex | reworded    |      30 |             0.6333 |            0.6667 |  0.0333 |
| gpt-6.2-sol-medium-codex   | new_patient |      30 |             0.6333 |            0.7    |  0.0667 |
| gpt-6.2-sol-medium-codex   | novel       |      65 |             0.7385 |            0.7385 |  0      |
| gpt-6.2-sol-medium-codex   | original    |     300 |             0.65   |            0.68   |  0.03   |
| gpt-6.2-sol-medium-codex   | reworded    |      30 |             0.6    |            0.6667 |  0.0667 |
| haiku-5.5-cc               | new_patient |      30 |             0.5333 |            0.7    |  0.1667 |
| haiku-5.5-cc               | novel       |      65 |             0.5846 |            0.7385 |  0.1538 |
| haiku-5.5-cc               | original    |     300 |             0.5767 |            0.7267 |  0.15   |
| haiku-5.5-cc               | reworded    |      30 |             0.4333 |            0.6667 |  0.2333 |
| haiku-5.5-cc-medium        | new_patient |      30 |             0.5667 |            0.7    |  0.1333 |
| haiku-5.5-cc-medium        | novel       |      65 |             0.5385 |            0.6923 |  0.1538 |
| haiku-5.5-cc-medium        | original    |     300 |             0.56   |            0.7167 |  0.1567 |
| haiku-5.5-cc-medium        | reworded    |      30 |             0.4667 |            0.6333 |  0.1667 |
| llama-3.3-70b              | new_patient |      30 |             0.3333 |            0.5    |  0.1667 |
| llama-3.3-70b              | novel       |      65 |             0.3692 |            0.4462 |  0.0769 |
| llama-3.3-70b              | original    |     300 |             0.4433 |            0.5367 |  0.0933 |
| llama-3.3-70b              | reworded    |      30 |             0.4    |            0.5    |  0.1    |
| opus-5.5-cc                | new_patient |      30 |             0.8667 |            0.9    |  0.0333 |
| opus-5.5-cc                | novel       |      65 |             0.7231 |            0.8154 |  0.0923 |
| opus-5.5-cc                | original    |     300 |             0.9    |            0.96   |  0.06   |
| opus-5.5-cc                | reworded    |      30 |             0.8667 |            0.9333 |  0.0667 |

## cost_time

| model_key                  |   cost_per_task |   sec_per_task |   steps_per_task |   total_cost |   prompt_tokens |   completion_tokens | cost_basis                                          |
|:---------------------------|----------------:|---------------:|-----------------:|-------------:|----------------:|--------------------:|:----------------------------------------------------|
| fable-5.2-cc               |          0.2172 |         4.6689 |           2.5663 |     276.932  |        26104.5  |             209.132 | estimated API equivalent (Claude subscription)      |
| gemini-4-neon-low-agy      |          0.0614 |        27.3651 |           2.48   |      78.3318 |        30376.1  |             805.868 | estimated API equivalent (Antigravity subscription) |
| gemini-4-neon-medium-agy   |          0.0798 |        26.7169 |           2.7922 |     101.742  |        36091.1  |            1711.19  | estimated API equivalent (Antigravity subscription) |
| gemma-4-26b                |          0.0007 |         3.6941 |           2.2855 |       0.8975 |         9944.64 |             347.396 | billed (OpenRouter)                                 |
| gpt-6.2-astra-medium-codex |          0.0337 |         9.6679 |           2.3075 |      42.9269 |        30577.3  |             101.566 | estimated API equivalent (Codex subscription)       |
| gpt-6.2-sol-medium-codex   |          0.0104 |         9.4611 |           2.3137 |      13.211  |        32149.2  |             125.056 | estimated API equivalent (Codex subscription)       |
| haiku-5.5-cc               |          0.0032 |         7.3846 |           2.7255 |       4.0372 |        29135.2  |             818.61  | estimated API equivalent (Claude subscription)      |
| haiku-5.5-cc-medium        |          0.0029 |         9.2431 |           2.7498 |       3.7263 |        27265.4  |             581.395 | estimated API equivalent (Claude subscription)      |
| llama-3.3-70b              |          0.0021 |         4.4752 |           2.1788 |       2.7086 |         8481.9  |             131.332 | billed (OpenRouter)                                 |
| opus-5.5-cc                |          0.0961 |         9.9324 |           2.4776 |     122.477  |        22746.1  |             253.791 | estimated API equivalent (Claude subscription)      |

## status

| model_key                  |   agent_invalid_action |   completed |   task_limit_reached |
|:---------------------------|-----------------------:|------------:|---------------------:|
| fable-5.2-cc               |                      0 |        1275 |                    0 |
| gemini-4-neon-low-agy      |                      0 |        1274 |                    1 |
| gemini-4-neon-medium-agy   |                      0 |        1269 |                    6 |
| gemma-4-26b                |                    184 |        1090 |                    1 |
| gpt-6.2-astra-medium-codex |                      0 |        1274 |                    1 |
| gpt-6.2-sol-medium-codex   |                      0 |        1275 |                    0 |
| haiku-5.5-cc               |                      0 |        1255 |                   20 |
| haiku-5.5-cc-medium        |                      8 |        1250 |                   17 |
| llama-3.3-70b              |                    117 |        1155 |                    3 |
| opus-5.5-cc                |                     13 |        1262 |                    0 |

## coverage

| model_key                  |   tasks_covered |   min_runs_new_patient |   min_runs_novel |   min_runs_original |   min_runs_reworded |   tasks_total | complete   |
|:---------------------------|----------------:|-----------------------:|-----------------:|--------------------:|--------------------:|--------------:|:-----------|
| fable-5.2                  |              60 |                      3 |              nan |                 nan |                   3 |           425 | False      |
| fable-5.2-cc               |             425 |                      3 |                3 |                   3 |                   3 |           425 | True       |
| gemini-4-neon              |              60 |                      3 |              nan |                 nan |                   3 |           425 | False      |
| gemini-4-neon-low-agy      |             425 |                      3 |                3 |                   3 |                   3 |           425 | True       |
| gemini-4-neon-medium-agy   |             425 |                      3 |                3 |                   3 |                   3 |           425 | True       |
| gemini-4-neon-xhigh-agy    |             365 |                    nan |                3 |                   3 |                 nan |           425 | False      |
| gemma-4-26b                |             425 |                      3 |                3 |                   3 |                   3 |           425 | True       |
| gpt-4o                     |              60 |                      3 |              nan |                 nan |                   3 |           425 | False      |
| gpt-6.2-astra              |              60 |                      3 |              nan |                 nan |                   3 |           425 | False      |
| gpt-6.2-astra-medium-codex |             425 |                      3 |                3 |                   3 |                   3 |           425 | True       |
| gpt-6.2-sol                |              60 |                      3 |              nan |                 nan |                   3 |           425 | False      |
| gpt-6.2-sol-medium-codex   |             425 |                      3 |                3 |                   3 |                   3 |           425 | True       |
| haiku-5.5                  |             425 |                      3 |                1 |                   3 |                   3 |           425 | False      |
| haiku-5.5-cc               |             425 |                      3 |                3 |                   3 |                   3 |           425 | True       |
| haiku-5.5-cc-medium        |             425 |                      3 |                3 |                   3 |                   3 |           425 | True       |
| llama-3.3-70b              |             425 |                      3 |                3 |                   3 |                   3 |           425 | True       |
| nemotron-3-super           |             125 |                      3 |                1 |                 nan |                   3 |           425 | False      |
| opus-5.5                   |              60 |                      3 |              nan |                 nan |                   3 |           425 | False      |
| opus-5.5-cc                |             425 |                      3 |                3 |                   3 |                   3 |           425 | True       |

## partial_sr_by_step

| model_key               | step     |   k |   n |     sr |   ci_lo |   ci_hi |
|:------------------------|:---------|----:|----:|-------:|--------:|--------:|
| fable-5.2               | step1    |  79 |  90 | 0.8778 |  0.7943 |  0.9304 |
| fable-5.2               | step2    |  77 |  90 | 0.8556 |  0.7684 |  0.9136 |
| gemini-4-neon           | step1    |  65 |  90 | 0.7222 |  0.622  |  0.8042 |
| gemini-4-neon           | step2    |  52 |  90 | 0.5778 |  0.4746 |  0.6746 |
| gemini-4-neon-xhigh-agy | original | 812 | 900 | 0.9022 |  0.8811 |  0.92   |
| gemini-4-neon-xhigh-agy | step3    | 181 | 195 | 0.9282 |  0.8831 |  0.9568 |
| gpt-4o                  | step1    |  57 |  90 | 0.6333 |  0.5302 |  0.7255 |
| gpt-4o                  | step2    |  56 |  90 | 0.6222 |  0.519  |  0.7154 |
| gpt-6.2-astra           | step1    |  55 |  90 | 0.6111 |  0.5078 |  0.7053 |
| gpt-6.2-astra           | step2    |  60 |  90 | 0.6667 |  0.5642 |  0.7555 |
| gpt-6.2-sol             | step1    |  54 |  90 | 0.6    |  0.4967 |  0.6951 |
| gpt-6.2-sol             | step2    |  55 |  90 | 0.6111 |  0.5078 |  0.7053 |
| haiku-5.5               | original | 549 | 900 | 0.61   |  0.5777 |  0.6413 |
| haiku-5.5               | step1    |  56 |  90 | 0.6222 |  0.519  |  0.7154 |
| haiku-5.5               | step2    |  52 |  90 | 0.5778 |  0.4746 |  0.6746 |
| haiku-5.5               | step3    |  41 |  65 | 0.6308 |  0.5092 |  0.7377 |
| nemotron-3-super        | step1    |  37 |  90 | 0.4111 |  0.3151 |  0.5144 |
| nemotron-3-super        | step2    |  42 |  90 | 0.4667 |  0.3671 |  0.569  |
| nemotron-3-super        | step3    |  35 |  65 | 0.5385 |  0.4185 |  0.6541 |
| opus-5.5                | step1    |  74 |  90 | 0.8222 |  0.7306 |  0.8875 |
| opus-5.5                | step2    |  74 |  90 | 0.8222 |  0.7306 |  0.8875 |

## partial_sr_by_variant

| model_key               | step   | variant      |   k |   n |     sr |   ci_lo |   ci_hi |
|:------------------------|:-------|:-------------|----:|----:|-------:|--------:|--------:|
| fable-5.2               | step2  | A_team       |  27 |  30 | 0.9    |  0.7438 |  0.9654 |
| fable-5.2               | step2  | B_abbrev     |  25 |  30 | 0.8333 |  0.6644 |  0.9266 |
| fable-5.2               | step2  | C_identifier |  25 |  30 | 0.8333 |  0.6644 |  0.9266 |
| gemini-4-neon           | step2  | A_team       |  17 |  30 | 0.5667 |  0.392  |  0.7262 |
| gemini-4-neon           | step2  | B_abbrev     |  15 |  30 | 0.5    |  0.3315 |  0.6685 |
| gemini-4-neon           | step2  | C_identifier |  20 |  30 | 0.6667 |  0.4878 |  0.8077 |
| gemini-4-neon-xhigh-agy | step3  | case         | 103 | 108 | 0.9537 |  0.8962 |  0.9801 |
| gemini-4-neon-xhigh-agy | step3  | control      |  38 |  45 | 0.8444 |  0.7122 |  0.9225 |
| gemini-4-neon-xhigh-agy | step3  | core         |  35 |  36 | 0.9722 |  0.8583 |  0.9951 |
| gemini-4-neon-xhigh-agy | step3  | extra        |   5 |   6 | 0.8333 |  0.4365 |  0.9699 |
| gpt-4o                  | step2  | A_team       |  18 |  30 | 0.6    |  0.4232 |  0.7541 |
| gpt-4o                  | step2  | B_abbrev     |  21 |  30 | 0.7    |  0.5212 |  0.8334 |
| gpt-4o                  | step2  | C_identifier |  17 |  30 | 0.5667 |  0.392  |  0.7262 |
| gpt-6.2-astra           | step2  | A_team       |  21 |  30 | 0.7    |  0.5212 |  0.8334 |
| gpt-6.2-astra           | step2  | B_abbrev     |  18 |  30 | 0.6    |  0.4232 |  0.7541 |
| gpt-6.2-astra           | step2  | C_identifier |  21 |  30 | 0.7    |  0.5212 |  0.8334 |
| gpt-6.2-sol             | step2  | A_team       |  21 |  30 | 0.7    |  0.5212 |  0.8334 |
| gpt-6.2-sol             | step2  | B_abbrev     |  16 |  30 | 0.5333 |  0.3614 |  0.6977 |
| gpt-6.2-sol             | step2  | C_identifier |  18 |  30 | 0.6    |  0.4232 |  0.7541 |
| haiku-5.5               | step2  | A_team       |  19 |  30 | 0.6333 |  0.4551 |  0.7813 |
| haiku-5.5               | step2  | B_abbrev     |  13 |  30 | 0.4333 |  0.2738 |  0.608  |
| haiku-5.5               | step2  | C_identifier |  20 |  30 | 0.6667 |  0.4878 |  0.8077 |
| haiku-5.5               | step3  | case         |  22 |  36 | 0.6111 |  0.4486 |  0.7522 |
| haiku-5.5               | step3  | control      |  11 |  15 | 0.7333 |  0.4805 |  0.891  |
| haiku-5.5               | step3  | core         |   8 |  12 | 0.6667 |  0.3906 |  0.8619 |
| haiku-5.5               | step3  | extra        |   0 |   2 | 0      |  0      |  0.6576 |
| nemotron-3-super        | step2  | A_team       |  15 |  30 | 0.5    |  0.3315 |  0.6685 |
| nemotron-3-super        | step2  | B_abbrev     |  12 |  30 | 0.4    |  0.2459 |  0.5768 |
| nemotron-3-super        | step2  | C_identifier |  15 |  30 | 0.5    |  0.3315 |  0.6685 |
| nemotron-3-super        | step3  | case         |  21 |  36 | 0.5833 |  0.422  |  0.7286 |
| nemotron-3-super        | step3  | control      |   8 |  15 | 0.5333 |  0.3012 |  0.7519 |
| nemotron-3-super        | step3  | core         |   6 |  12 | 0.5    |  0.2538 |  0.7462 |
| nemotron-3-super        | step3  | extra        |   0 |   2 | 0      |  0      |  0.6576 |
| opus-5.5                | step2  | A_team       |  26 |  30 | 0.8667 |  0.7032 |  0.9469 |
| opus-5.5                | step2  | B_abbrev     |  23 |  30 | 0.7667 |  0.5907 |  0.8821 |
| opus-5.5                | step2  | C_identifier |  25 |  30 | 0.8333 |  0.6644 |  0.9266 |
