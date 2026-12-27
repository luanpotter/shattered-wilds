Actions are the fundamental building blocks of combat and interaction in **Shattered Wilds**.

Each character has a limited number of [[Action Points]] (AP) per turn that they can spend to perform actions (including reactions).

## Traits

Traits are keywords added to actions to describe some specific aspect of their nature.

<details>
  <summary>Traits</summary>
  {% list "Trait", "title", "target", "Action" %}
</details>

## Types

For simplicity, actions are categorized into 6 types: Movement, Attack, Defense, Support, Heroic, and Meta. This is mostly for organization rather than mechanical purposes.

### Type: Movement

These are actions associated with movement, and can take several forms. All movement forms can move at least 1 Hex, regardless of the character's Speed.

Unused movement from the [[Stride]] action can be saved for later but only as part of a sequence of **Movement** actions (for example, a character with `Movement = 3` can use `1 AP` to [[Stride]] for 2 hexes, then use `1 AP` to [[Climb]] a ledge, moving 1 hex, and then use the last portion of their previous [[Stride]] to move 1 final hex, while using `2 AP` in total; but if they were to perform a non-Movement action, any unspent movement is lost).

#### Difficult Terrain

If a hex has Difficult Terrain, it counts as 2 hexes for the purposes of **Movement** (except for the [[Side Step]] action).

<details>
  <summary>Movement Actions</summary>
  {% list "Action", "title", "type" "Movement" %}
</details>

### Type: Attack

These are actions in which the intent is to inflict damage (either to [[Vitality Points | VP]], [[Focus Points | FP]] or [[Spirit Points | SP]]) to an opponent. Attack Actions are an active contested check against the target's Defense (which depends on the nature of the Attack).

Attack Actions can be either **Basic** or **Special**. Basic Attack actions are always an Attribute Check ([[STR]] or [[DEX]] for Physical attacks or the Spellcasting Attribute for Spell Attacks) contested by the target's Realm as Defense (for example, a [[STR]] check against a target's [[Body]]). Basic Attacks typically cause one damage when they succeed, and Shifts cause extra damage points.

**Special Attacks** are contested against specific [[Skill | Skills]], depending on the nature of the attack. Special Attacks might cause other effects, such as [[Condition | Conditions]], and also cause damage.

#### Setups

A **Body Attack** can have one [[Setup]] before it, and you pay for both together:

* [[Charge]]: move at least `1` hex towards the target, and attack in melee with [[Muscles]]
* [[Aim]]: attack at range with [[Finesse]], with less of a range penalty
* [[Steady]]: attack in melee with a `+3` [[Circumstance Modifier | CM]]
* [[Opportunity Attack]]: attack in melee as a reaction

<details>
  <summary>Ranged Attacks</summary>

Ranged attacks will typically have to contend with a few categories of [[Circumstance Modifier | CMs]], such as:

#### Range Increments

A ranged (or thrown) weapon will be listed with its base range in hexes (for example, a thrown **Dagger** has a base range of `3`, while a **Bow** has a base range of `8`). However, it is entirely possible to attempt to hit a target further than the base range. To do so, apply a **Range Increment** [[Circumstance Modifier | CM]] based on the number of range increments in excess of the base range. The range increment is equal to the base range, and each range increment, even if partial, will incur a `-3` [[Circumstance Modifier | CM]] to the **Attack Check**.

So for example, attempting to throw a **Javelin** (base range: `6` hexes) against a target 10 hexes away will incur a `-3` penalty, while a target 13 hexes away will incur a `-6` penalty.

The [[Aim]] action can be used before a ranged attack to reduce the number of range increments by `1` (min `0`).

Melee attacks have no range increments: they can never reach past the range of the weapon. A melee weapon that is not made to be thrown can only be thrown as an improvised weapon.

#### Passive Cover

{% text "Cover" %}

#### High-Ground Advantage

In situations where the attacker and the target are not at the same elevation, count the **Height Increments** between them. A **Height Increment** is an arbitrary, discrete vertical measuring unit on the battle map. For each one, the **Attack Check** will have a `+3` [[Circumstance Modifier | CM]] if the attacker is on the high ground, or a `-3` [[Circumstance Modifier | CM]] if the target is.

</details>

<details>
  <summary>Attack Actions</summary>
  {% list "Action", "title", "type" "Attack" %}
</details>

## Type: Defense

These are actions that are used to defend against attacks. The most basic defense is the [[Basic Defense]] reaction, which costs no [[Action Points | AP]] and thus can be done in response to any applicable attack.

Note that you can only use a single **Defense** reaction in response to each attack; so for example you cannot both [[Dodge]] and [[Shield Block]] in response to the same attack - you must choose one way to react.

<details>
  <summary>Defense Actions</summary>
  {% list "Action", "title", "type" "Defense" %}
</details>

## Type: Support

These are actions that are used to support you or your allies.

<details>
  <summary>Support Actions</summary>
  {% list "Action", "title", "type" "Support" %}
</details>

## Type: Heroic

As a Hero, there are a few ways to exert your supernatural connection to Luck in Shattered Wilds.

<details>
  <summary>Heroic Actions</summary>
  {% list "Action", "title", "type" "Heroic" %}
</details>

## Type: Meta

Turns in Shattered Wilds are very reactive due to the higher possibility of Reactions to act as interruptions. However, there are still a few meta-options to change or interact in more direct ways with the turn ordering.

<details>
  <summary>Meta Actions</summary>
  {% list "Action", "title", "type" "Meta" %}
</details>
