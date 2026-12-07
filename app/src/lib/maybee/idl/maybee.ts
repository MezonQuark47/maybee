/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/maybee.json`.
 */
export type Maybee = {
  "address": "6Xj8LgtBeTzALR5pABgjBiqdFNhi8pRf5bkva6CGEsWA",
  "metadata": {
    "name": "maybee",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Parent-controlled play-points prediction market for kids"
  },
  "instructions": [
    {
      "name": "approveGoal",
      "discriminator": [
        78,
        57,
        200,
        221,
        83,
        112,
        237,
        84
      ],
      "accounts": [
        {
          "name": "parent",
          "signer": true
        },
        {
          "name": "market",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  114,
                  107,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "market.id",
                "account": "market"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "matchBps",
          "type": "u16"
        }
      ]
    },
    {
      "name": "cancelMarket",
      "discriminator": [
        205,
        121,
        84,
        210,
        222,
        71,
        150,
        11
      ],
      "accounts": [
        {
          "name": "authority",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "market",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  114,
                  107,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "market.id",
                "account": "market"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "claim",
      "discriminator": [
        62,
        198,
        214,
        193,
        213,
        159,
        108,
        210
      ],
      "accounts": [
        {
          "name": "market",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  114,
                  107,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "market.id",
                "account": "market"
              }
            ]
          }
        },
        {
          "name": "childProfile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  104,
                  105,
                  108,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "childProfile.parent",
                "account": "childProfile"
              },
              {
                "kind": "account",
                "path": "childProfile.index",
                "account": "childProfile"
              }
            ]
          }
        },
        {
          "name": "position",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  111,
                  115,
                  105,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "market"
              },
              {
                "kind": "account",
                "path": "childProfile"
              }
            ]
          }
        },
        {
          "name": "childSigner",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "claimAllowance",
      "discriminator": [
        110,
        225,
        123,
        234,
        197,
        163,
        110,
        176
      ],
      "accounts": [
        {
          "name": "childSigner",
          "signer": true
        },
        {
          "name": "childProfile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  104,
                  105,
                  108,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "childProfile.parent",
                "account": "childProfile"
              },
              {
                "kind": "account",
                "path": "childProfile.index",
                "account": "childProfile"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "createChild",
      "discriminator": [
        111,
        163,
        247,
        122,
        209,
        177,
        241,
        4
      ],
      "accounts": [
        {
          "name": "parent",
          "writable": true,
          "signer": true,
          "relations": [
            "parentProfile"
          ]
        },
        {
          "name": "parentProfile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  97,
                  114,
                  101,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "parent"
              }
            ]
          }
        },
        {
          "name": "childProfile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  104,
                  105,
                  108,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "parent"
              },
              {
                "kind": "account",
                "path": "parentProfile.childCount",
                "account": "parentProfile"
              }
            ]
          }
        },
        {
          "name": "childSigner",
          "writable": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "nickname",
          "type": "string"
        },
        {
          "name": "avatarId",
          "type": "u8"
        },
        {
          "name": "policy",
          "type": {
            "defined": {
              "name": "policy"
            }
          }
        },
        {
          "name": "startingPoints",
          "type": "u64"
        },
        {
          "name": "feeLamports",
          "type": "u64"
        }
      ]
    },
    {
      "name": "createMarket",
      "discriminator": [
        103,
        226,
        97,
        235,
        200,
        188,
        251,
        254
      ],
      "accounts": [
        {
          "name": "creator",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "parentProfile",
          "docs": [
            "Required for Family markets: the creator's parent profile."
          ],
          "optional": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  97,
                  114,
                  101,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "creator"
              }
            ]
          }
        },
        {
          "name": "market",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  114,
                  107,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "config.marketCount",
                "account": "config"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "params",
          "type": {
            "defined": {
              "name": "createMarketParams"
            }
          }
        }
      ]
    },
    {
      "name": "grantPoints",
      "discriminator": [
        96,
        46,
        114,
        26,
        0,
        91,
        183,
        172
      ],
      "accounts": [
        {
          "name": "parent",
          "signer": true,
          "relations": [
            "childProfile"
          ]
        },
        {
          "name": "childProfile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  104,
                  105,
                  108,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "parent"
              },
              {
                "kind": "account",
                "path": "childProfile.index",
                "account": "childProfile"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    },
    {
      "name": "initializeConfig",
      "discriminator": [
        208,
        127,
        21,
        1,
        194,
        190,
        196,
        70
      ],
      "accounts": [
        {
          "name": "admin",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "curator",
          "type": "pubkey"
        },
        {
          "name": "resolver",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "placePrediction",
      "discriminator": [
        79,
        46,
        195,
        197,
        50,
        91,
        88,
        229
      ],
      "accounts": [
        {
          "name": "childSigner",
          "writable": true,
          "signer": true
        },
        {
          "name": "childProfile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  104,
                  105,
                  108,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "childProfile.parent",
                "account": "childProfile"
              },
              {
                "kind": "account",
                "path": "childProfile.index",
                "account": "childProfile"
              }
            ]
          }
        },
        {
          "name": "market",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  114,
                  107,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "market.id",
                "account": "market"
              }
            ]
          }
        },
        {
          "name": "position",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  111,
                  115,
                  105,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "market"
              },
              {
                "kind": "account",
                "path": "childProfile"
              }
            ]
          }
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "side",
          "type": "bool"
        },
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    },
    {
      "name": "proposeGoal",
      "discriminator": [
        233,
        67,
        51,
        126,
        69,
        239,
        236,
        148
      ],
      "accounts": [
        {
          "name": "childSigner",
          "writable": true,
          "signer": true
        },
        {
          "name": "childProfile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  104,
                  105,
                  108,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "childProfile.parent",
                "account": "childProfile"
              },
              {
                "kind": "account",
                "path": "childProfile.index",
                "account": "childProfile"
              }
            ]
          }
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "market",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  114,
                  107,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "config.marketCount",
                "account": "config"
              }
            ]
          }
        },
        {
          "name": "position",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  111,
                  115,
                  105,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "market"
              },
              {
                "kind": "account",
                "path": "childProfile"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "title",
          "type": "string"
        },
        {
          "name": "deadline",
          "type": "i64"
        },
        {
          "name": "stake",
          "type": "u64"
        }
      ]
    },
    {
      "name": "registerParent",
      "discriminator": [
        156,
        164,
        22,
        156,
        96,
        213,
        104,
        207
      ],
      "accounts": [
        {
          "name": "parent",
          "writable": true,
          "signer": true
        },
        {
          "name": "parentProfile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  97,
                  114,
                  101,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "parent"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "rejectGoal",
      "discriminator": [
        17,
        124,
        182,
        24,
        184,
        200,
        193,
        190
      ],
      "accounts": [
        {
          "name": "parent",
          "signer": true,
          "relations": [
            "childProfile"
          ]
        },
        {
          "name": "market",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  114,
                  107,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "market.id",
                "account": "market"
              }
            ]
          }
        },
        {
          "name": "childProfile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  104,
                  105,
                  108,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "parent"
              },
              {
                "kind": "account",
                "path": "childProfile.index",
                "account": "childProfile"
              }
            ]
          }
        },
        {
          "name": "position",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  111,
                  115,
                  105,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "market"
              },
              {
                "kind": "account",
                "path": "childProfile"
              }
            ]
          }
        },
        {
          "name": "childSigner",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "requestLimitChange",
      "discriminator": [
        126,
        43,
        94,
        92,
        205,
        140,
        172,
        84
      ],
      "accounts": [
        {
          "name": "childSigner",
          "writable": true,
          "signer": true
        },
        {
          "name": "childProfile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  104,
                  105,
                  108,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "childProfile.parent",
                "account": "childProfile"
              },
              {
                "kind": "account",
                "path": "childProfile.index",
                "account": "childProfile"
              }
            ]
          }
        },
        {
          "name": "limitRequest",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  108,
                  105,
                  109,
                  105,
                  116,
                  95,
                  114,
                  101,
                  113
                ]
              },
              {
                "kind": "account",
                "path": "childProfile"
              },
              {
                "kind": "account",
                "path": "childProfile.limitNonce",
                "account": "childProfile"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "kind",
          "type": "u8"
        },
        {
          "name": "requestedValue",
          "type": "u64"
        },
        {
          "name": "reasonCode",
          "type": "u8"
        }
      ]
    },
    {
      "name": "resolveByPyth",
      "discriminator": [
        219,
        200,
        104,
        79,
        212,
        84,
        194,
        169
      ],
      "accounts": [
        {
          "name": "market",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  114,
                  107,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "market.id",
                "account": "market"
              }
            ]
          }
        },
        {
          "name": "priceUpdate",
          "docs": [
            "verification and feed are checked in the handler."
          ]
        }
      ],
      "args": []
    },
    {
      "name": "resolveByResolver",
      "discriminator": [
        77,
        65,
        250,
        207,
        81,
        240,
        63,
        91
      ],
      "accounts": [
        {
          "name": "resolver",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "market",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  114,
                  107,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "market.id",
                "account": "market"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "outcome",
          "type": "bool"
        },
        {
          "name": "evidenceUri",
          "type": "string"
        }
      ]
    },
    {
      "name": "resolveGoal",
      "discriminator": [
        177,
        90,
        77,
        251,
        7,
        65,
        29,
        212
      ],
      "accounts": [
        {
          "name": "parent",
          "signer": true
        },
        {
          "name": "market",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  114,
                  107,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "market.id",
                "account": "market"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "achieved",
          "type": "bool"
        },
        {
          "name": "noteUri",
          "type": "string"
        }
      ]
    },
    {
      "name": "resolveManual",
      "discriminator": [
        64,
        38,
        4,
        174,
        253,
        126,
        73,
        213
      ],
      "accounts": [
        {
          "name": "resolver",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "market",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  114,
                  107,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "market.id",
                "account": "market"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "outcome",
          "type": "bool"
        },
        {
          "name": "evidenceUri",
          "type": "string"
        }
      ]
    },
    {
      "name": "respondLimitRequest",
      "discriminator": [
        98,
        159,
        110,
        14,
        127,
        58,
        103,
        51
      ],
      "accounts": [
        {
          "name": "parent",
          "signer": true,
          "relations": [
            "childProfile"
          ]
        },
        {
          "name": "childProfile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  104,
                  105,
                  108,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "parent"
              },
              {
                "kind": "account",
                "path": "childProfile.index",
                "account": "childProfile"
              }
            ]
          }
        },
        {
          "name": "limitRequest",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  108,
                  105,
                  109,
                  105,
                  116,
                  95,
                  114,
                  101,
                  113
                ]
              },
              {
                "kind": "account",
                "path": "childProfile"
              },
              {
                "kind": "account",
                "path": "limitRequest.nonce",
                "account": "limitRequest"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "approve",
          "type": "bool"
        }
      ]
    },
    {
      "name": "rotateChildSigner",
      "discriminator": [
        69,
        52,
        251,
        79,
        43,
        178,
        2,
        192
      ],
      "accounts": [
        {
          "name": "parent",
          "writable": true,
          "signer": true,
          "relations": [
            "childProfile"
          ]
        },
        {
          "name": "childProfile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  104,
                  105,
                  108,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "parent"
              },
              {
                "kind": "account",
                "path": "childProfile.index",
                "account": "childProfile"
              }
            ]
          }
        },
        {
          "name": "newSigner",
          "writable": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "feeLamports",
          "type": "u64"
        }
      ]
    },
    {
      "name": "setChildActive",
      "discriminator": [
        57,
        142,
        133,
        202,
        169,
        251,
        224,
        42
      ],
      "accounts": [
        {
          "name": "parent",
          "signer": true,
          "relations": [
            "childProfile"
          ]
        },
        {
          "name": "childProfile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  104,
                  105,
                  108,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "parent"
              },
              {
                "kind": "account",
                "path": "childProfile.index",
                "account": "childProfile"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "active",
          "type": "bool"
        }
      ]
    },
    {
      "name": "setConfig",
      "discriminator": [
        108,
        158,
        154,
        175,
        212,
        98,
        52,
        66
      ],
      "accounts": [
        {
          "name": "admin",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "curator",
          "type": "pubkey"
        },
        {
          "name": "resolver",
          "type": "pubkey"
        },
        {
          "name": "paused",
          "type": "bool"
        }
      ]
    },
    {
      "name": "topUpChildFees",
      "discriminator": [
        124,
        156,
        192,
        180,
        184,
        1,
        151,
        219
      ],
      "accounts": [
        {
          "name": "parent",
          "writable": true,
          "signer": true,
          "relations": [
            "childProfile"
          ]
        },
        {
          "name": "childProfile",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  104,
                  105,
                  108,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "parent"
              },
              {
                "kind": "account",
                "path": "childProfile.index",
                "account": "childProfile"
              }
            ]
          }
        },
        {
          "name": "childSigner",
          "writable": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "lamports",
          "type": "u64"
        }
      ]
    },
    {
      "name": "updatePolicy",
      "discriminator": [
        212,
        245,
        246,
        7,
        163,
        151,
        18,
        57
      ],
      "accounts": [
        {
          "name": "parent",
          "signer": true,
          "relations": [
            "childProfile"
          ]
        },
        {
          "name": "childProfile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  104,
                  105,
                  108,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "parent"
              },
              {
                "kind": "account",
                "path": "childProfile.index",
                "account": "childProfile"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "policy",
          "type": {
            "defined": {
              "name": "policy"
            }
          }
        }
      ]
    }
  ],
  "accounts": [
    {
      "name": "childProfile",
      "discriminator": [
        168,
        83,
        135,
        85,
        134,
        176,
        213,
        191
      ]
    },
    {
      "name": "config",
      "discriminator": [
        155,
        12,
        170,
        224,
        30,
        250,
        204,
        130
      ]
    },
    {
      "name": "limitRequest",
      "discriminator": [
        91,
        173,
        116,
        149,
        124,
        136,
        60,
        239
      ]
    },
    {
      "name": "market",
      "discriminator": [
        219,
        190,
        213,
        55,
        0,
        227,
        198,
        154
      ]
    },
    {
      "name": "parentProfile",
      "discriminator": [
        98,
        190,
        15,
        135,
        101,
        160,
        31,
        47
      ]
    },
    {
      "name": "position",
      "discriminator": [
        170,
        188,
        143,
        228,
        122,
        64,
        247,
        208
      ]
    }
  ],
  "events": [
    {
      "name": "childCreated",
      "discriminator": [
        70,
        15,
        83,
        47,
        230,
        131,
        138,
        237
      ]
    },
    {
      "name": "claimed",
      "discriminator": [
        217,
        192,
        123,
        72,
        108,
        150,
        248,
        33
      ]
    },
    {
      "name": "goalApproved",
      "discriminator": [
        68,
        115,
        14,
        54,
        96,
        116,
        147,
        43
      ]
    },
    {
      "name": "goalProposed",
      "discriminator": [
        91,
        149,
        142,
        15,
        40,
        65,
        131,
        32
      ]
    },
    {
      "name": "goalResolved",
      "discriminator": [
        18,
        249,
        243,
        28,
        168,
        197,
        152,
        155
      ]
    },
    {
      "name": "limitRequested",
      "discriminator": [
        108,
        245,
        53,
        182,
        51,
        9,
        223,
        66
      ]
    },
    {
      "name": "limitResponded",
      "discriminator": [
        245,
        76,
        80,
        144,
        111,
        141,
        171,
        212
      ]
    },
    {
      "name": "marketCancelled",
      "discriminator": [
        139,
        163,
        33,
        168,
        19,
        180,
        81,
        170
      ]
    },
    {
      "name": "marketResolved",
      "discriminator": [
        89,
        67,
        230,
        95,
        143,
        106,
        199,
        202
      ]
    },
    {
      "name": "policyUpdated",
      "discriminator": [
        225,
        112,
        112,
        67,
        95,
        236,
        245,
        161
      ]
    },
    {
      "name": "predictionPlaced",
      "discriminator": [
        230,
        40,
        242,
        26,
        50,
        92,
        158,
        221
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "categoryNotAllowed",
      "msg": "This topic isn't turned on yet"
    },
    {
      "code": 6001,
      "name": "stakeTooHigh",
      "msg": "Stake is above the per-question limit"
    },
    {
      "code": 6002,
      "name": "weeklyLossCapReached",
      "msg": "Weekly points-at-risk limit reached"
    },
    {
      "code": 6003,
      "name": "tooManyOpenPredictions",
      "msg": "Too many open predictions"
    },
    {
      "code": 6004,
      "name": "coolingDown",
      "msg": "Cooling down after losses"
    },
    {
      "code": 6005,
      "name": "outsideAllowedHours",
      "msg": "Predictions are outside the allowed hours"
    },
    {
      "code": 6006,
      "name": "childPaused",
      "msg": "This child account is paused"
    },
    {
      "code": 6007,
      "name": "insufficientPoints",
      "msg": "Not enough points"
    },
    {
      "code": 6008,
      "name": "marketClosed",
      "msg": "This question is closed"
    },
    {
      "code": 6009,
      "name": "goalYesOnly",
      "msg": "Goals can only be backed with YES"
    },
    {
      "code": 6010,
      "name": "notYourGoal",
      "msg": "Only the child who set this goal can back it"
    },
    {
      "code": 6011,
      "name": "wrongFamily",
      "msg": "This question belongs to another family"
    },
    {
      "code": 6012,
      "name": "sideAlreadyChosen",
      "msg": "Already predicted the other side of this question"
    },
    {
      "code": 6013,
      "name": "amountTooSmall",
      "msg": "Pick at least 1 point"
    },
    {
      "code": 6014,
      "name": "allowanceNotReady",
      "msg": "The weekly allowance is not ready yet"
    },
    {
      "code": 6015,
      "name": "notChildSigner",
      "msg": "Signer is not this child's registered key"
    },
    {
      "code": 6016,
      "name": "unauthorized",
      "msg": "Not authorized"
    },
    {
      "code": 6017,
      "name": "invalidInput",
      "msg": "Invalid input"
    },
    {
      "code": 6018,
      "name": "textTooLong",
      "msg": "Text is too long"
    },
    {
      "code": 6019,
      "name": "tooManyChildren",
      "msg": "A family can have at most 8 children"
    },
    {
      "code": 6020,
      "name": "wrongStatus",
      "msg": "The market is not in the right state for this"
    },
    {
      "code": 6021,
      "name": "wrongSource",
      "msg": "Wrong resolution source for this instruction"
    },
    {
      "code": 6022,
      "name": "tooEarly",
      "msg": "Too early to resolve"
    },
    {
      "code": 6023,
      "name": "pythInvalidAccount",
      "msg": "Invalid Pyth price account"
    },
    {
      "code": 6024,
      "name": "pythWrongFeed",
      "msg": "The Pyth price update is for another feed"
    },
    {
      "code": 6025,
      "name": "pythNotVerified",
      "msg": "The Pyth price update is not fully verified"
    },
    {
      "code": 6026,
      "name": "pythStale",
      "msg": "The Pyth price was published before the deadline"
    },
    {
      "code": 6027,
      "name": "requestNotPending",
      "msg": "This request is not pending"
    },
    {
      "code": 6028,
      "name": "programPaused",
      "msg": "Maybee is paused"
    },
    {
      "code": 6029,
      "name": "mathOverflow",
      "msg": "Arithmetic overflow"
    },
    {
      "code": 6030,
      "name": "pythWindowMissed",
      "msg": "The Pyth price was published after the settlement window"
    },
    {
      "code": 6031,
      "name": "pythNotSponsoredFeed",
      "msg": "Only the feed's sponsored Pyth price account can settle a question"
    },
    {
      "code": 6032,
      "name": "goalStakeLocked",
      "msg": "A goal's points are set when it is proposed"
    }
  ],
  "types": [
    {
      "name": "childCreated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "parent",
            "type": "pubkey"
          },
          {
            "name": "child",
            "type": "pubkey"
          },
          {
            "name": "nickname",
            "type": "string"
          },
          {
            "name": "startingPoints",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "childProfile",
      "docs": [
        "A child exists only because a parent created it: PDA [\"child\", parent, index]."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "parent",
            "type": "pubkey"
          },
          {
            "name": "childSigner",
            "docs": [
              "The device key created by the parent's app. Only this key can act for the child."
            ],
            "type": "pubkey"
          },
          {
            "name": "index",
            "type": "u8"
          },
          {
            "name": "nickname",
            "type": "string"
          },
          {
            "name": "avatarId",
            "type": "u8"
          },
          {
            "name": "points",
            "docs": [
              "Play points. They can never be transferred, bought or cashed out."
            ],
            "type": "u64"
          },
          {
            "name": "active",
            "type": "bool"
          },
          {
            "name": "policy",
            "type": {
              "defined": {
                "name": "policy"
              }
            }
          },
          {
            "name": "stats",
            "type": {
              "defined": {
                "name": "stats"
              }
            }
          },
          {
            "name": "limitNonce",
            "type": "u32"
          },
          {
            "name": "createdAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "claimed",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "child",
            "type": "pubkey"
          },
          {
            "name": "market",
            "type": "pubkey"
          },
          {
            "name": "payout",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "config",
      "docs": [
        "Global settings: who curates global questions and which key is the weather robot."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "admin",
            "type": "pubkey"
          },
          {
            "name": "curator",
            "type": "pubkey"
          },
          {
            "name": "resolver",
            "type": "pubkey"
          },
          {
            "name": "marketCount",
            "type": "u64"
          },
          {
            "name": "paused",
            "type": "bool"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "createMarketParams",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "category",
            "type": "u8"
          },
          {
            "name": "question",
            "type": "string"
          },
          {
            "name": "closeTs",
            "type": "i64"
          },
          {
            "name": "resolveAfterTs",
            "type": "i64"
          },
          {
            "name": "source",
            "type": {
              "defined": {
                "name": "resolutionSource"
              }
            }
          },
          {
            "name": "family",
            "docs": [
              "false = Global (curator only), true = Family (the creator's own kids)."
            ],
            "type": "bool"
          }
        ]
      }
    },
    {
      "name": "goalApproved",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "market",
            "type": "pubkey"
          },
          {
            "name": "matchBps",
            "type": "u16"
          }
        ]
      }
    },
    {
      "name": "goalProposed",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "child",
            "type": "pubkey"
          },
          {
            "name": "market",
            "type": "pubkey"
          },
          {
            "name": "stake",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "goalResolved",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "market",
            "type": "pubkey"
          },
          {
            "name": "achieved",
            "type": "bool"
          }
        ]
      }
    },
    {
      "name": "limitRequest",
      "docs": [
        "\"Ask my parent\": PDA [\"limit_req\", child_profile, nonce]."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "child",
            "type": "pubkey"
          },
          {
            "name": "nonce",
            "type": "u32"
          },
          {
            "name": "kind",
            "type": "u8"
          },
          {
            "name": "requestedValue",
            "type": "u64"
          },
          {
            "name": "reasonCode",
            "type": "u8"
          },
          {
            "name": "status",
            "docs": [
              "0 = pending, 1 = approved, 2 = denied."
            ],
            "type": "u8"
          },
          {
            "name": "createdAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "limitRequested",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "child",
            "type": "pubkey"
          },
          {
            "name": "request",
            "type": "pubkey"
          },
          {
            "name": "kind",
            "type": "u8"
          },
          {
            "name": "requestedValue",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "limitResponded",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "child",
            "type": "pubkey"
          },
          {
            "name": "request",
            "type": "pubkey"
          },
          {
            "name": "approved",
            "type": "bool"
          }
        ]
      }
    },
    {
      "name": "market",
      "docs": [
        "A YES/NO question with parimutuel pools. Seeds give odds before anyone predicts."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "id",
            "type": "u64"
          },
          {
            "name": "creator",
            "type": "pubkey"
          },
          {
            "name": "scope",
            "type": {
              "defined": {
                "name": "scope"
              }
            }
          },
          {
            "name": "category",
            "type": "u8"
          },
          {
            "name": "question",
            "type": "string"
          },
          {
            "name": "closeTs",
            "type": "i64"
          },
          {
            "name": "resolveAfterTs",
            "type": "i64"
          },
          {
            "name": "source",
            "type": {
              "defined": {
                "name": "resolutionSource"
              }
            }
          },
          {
            "name": "seedYes",
            "type": "u64"
          },
          {
            "name": "seedNo",
            "type": "u64"
          },
          {
            "name": "yesPool",
            "type": "u64"
          },
          {
            "name": "noPool",
            "type": "u64"
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "marketStatus"
              }
            }
          },
          {
            "name": "outcome",
            "type": {
              "option": "bool"
            }
          },
          {
            "name": "evidenceUri",
            "type": "string"
          },
          {
            "name": "goalStake",
            "docs": [
              "Personal Goals only."
            ],
            "type": "u64"
          },
          {
            "name": "matchBps",
            "type": "u16"
          },
          {
            "name": "createdAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "marketCancelled",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "market",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "marketResolved",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "market",
            "type": "pubkey"
          },
          {
            "name": "outcome",
            "type": "bool"
          }
        ]
      }
    },
    {
      "name": "marketStatus",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "pendingApproval"
          },
          {
            "name": "open"
          },
          {
            "name": "resolved"
          },
          {
            "name": "cancelled"
          }
        ]
      }
    },
    {
      "name": "parentProfile",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "parent",
            "type": "pubkey"
          },
          {
            "name": "childCount",
            "type": "u8"
          },
          {
            "name": "createdAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "policy",
      "docs": [
        "Rules a parent sets for one child. Only the parent can change them."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "allowedCategories",
            "docs": [
              "Bit i set = category i allowed."
            ],
            "type": "u16"
          },
          {
            "name": "maxStakePerMarket",
            "type": "u64"
          },
          {
            "name": "weeklyLossCap",
            "docs": [
              "Points at risk plus points lost in one week must stay at or below this."
            ],
            "type": "u64"
          },
          {
            "name": "maxOpenPositions",
            "type": "u8"
          },
          {
            "name": "cooldownAfterLosses",
            "docs": [
              "This many losses in a row start a cooldown."
            ],
            "type": "u8"
          },
          {
            "name": "cooldownSeconds",
            "type": "u32"
          },
          {
            "name": "allowedHoursStart",
            "type": "u8"
          },
          {
            "name": "allowedHoursEnd",
            "type": "u8"
          },
          {
            "name": "utcOffsetMinutes",
            "type": "i16"
          },
          {
            "name": "weeklyAllowance",
            "type": "u64"
          },
          {
            "name": "refundOnFailBps",
            "type": "u16"
          }
        ]
      }
    },
    {
      "name": "policyUpdated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "parent",
            "type": "pubkey"
          },
          {
            "name": "child",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "position",
      "docs": [
        "One child's stake in one market: PDA [\"position\", market, child_profile]."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "market",
            "type": "pubkey"
          },
          {
            "name": "child",
            "type": "pubkey"
          },
          {
            "name": "side",
            "type": "bool"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "placedAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "predictionPlaced",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "child",
            "type": "pubkey"
          },
          {
            "name": "market",
            "type": "pubkey"
          },
          {
            "name": "side",
            "type": "bool"
          },
          {
            "name": "amount",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "resolutionSource",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "manual"
          },
          {
            "name": "resolver",
            "fields": [
              {
                "name": "locationLatE4",
                "type": "i32"
              },
              {
                "name": "locationLonE4",
                "type": "i32"
              },
              {
                "name": "metric",
                "type": "u8"
              },
              {
                "name": "thresholdE2",
                "type": "i32"
              },
              {
                "name": "comparator",
                "type": "u8"
              },
              {
                "name": "date",
                "type": "i64"
              }
            ]
          },
          {
            "name": "pyth",
            "fields": [
              {
                "name": "feedId",
                "type": {
                  "array": [
                    "u8",
                    32
                  ]
                }
              },
              {
                "name": "threshold",
                "type": "i64"
              },
              {
                "name": "expo",
                "type": "i32"
              },
              {
                "name": "comparator",
                "type": "u8"
              },
              {
                "name": "maxAgeSecs",
                "docs": [
                  "Settlement window: the price must be published within this many seconds after",
                  "`resolve_after_ts`. If nobody settles in time, anyone may cancel (refunds)."
                ],
                "type": "u32"
              }
            ]
          }
        ]
      }
    },
    {
      "name": "scope",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "global"
          },
          {
            "name": "family",
            "fields": [
              {
                "name": "parent",
                "type": "pubkey"
              }
            ]
          },
          {
            "name": "goal",
            "fields": [
              {
                "name": "parent",
                "type": "pubkey"
              },
              {
                "name": "child",
                "type": "pubkey"
              }
            ]
          }
        ]
      }
    },
    {
      "name": "stats",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "wins",
            "type": "u32"
          },
          {
            "name": "losses",
            "type": "u32"
          },
          {
            "name": "currentStreak",
            "type": "u32"
          },
          {
            "name": "bestStreak",
            "type": "u32"
          },
          {
            "name": "consecutiveLosses",
            "type": "u8"
          },
          {
            "name": "cooldownUntil",
            "type": "i64"
          },
          {
            "name": "openPositions",
            "type": "u8"
          },
          {
            "name": "weekIndex",
            "type": "u64"
          },
          {
            "name": "weekAtRisk",
            "type": "u64"
          },
          {
            "name": "weekLost",
            "type": "u64"
          },
          {
            "name": "lastAllowanceTs",
            "type": "i64"
          }
        ]
      }
    }
  ]
};
