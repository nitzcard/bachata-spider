# Bachata Spider

A free, no-registration library of bachata dance moves, discovered automatically from public videos and replayable at slow speeds for learning.

## Content

**Source Video**:
A public video by a creator, found on a video platform, from which Clips are taken.
_Avoid_: Post, upload, original

**Clip**:
A start–end time range within one Source Video that shows exactly one Combo. A Clip is a pointer into the Source Video, never a separate copy of the footage.
_Avoid_: Cut, segment, snippet, video

**Move**:
One named, atomic bachata figure, e.g. "cross-body lead". Names are assigned by this project from its own Move list, because bachata has no official naming.
_Avoid_: Step, figure, variation, exercise

**Combo**:
An ordered chain of one or more Moves, written `Move A → Move B → Move C`.
_Avoid_: Sequence, pattern, variation

**Creator**:
The person or channel who published a Source Video; always credited and linked on its Clips.
_Avoid_: Author, instructor, owner

**Library**:
Every Published Clip, as visitors browse it.
_Avoid_: Catalog, database, feed

## Classification

**Style**:
The bachata style a Clip belongs to: Dominican (includes "tradicional"), Sensual, or Zouk-influenced. The list is kept small on purpose.
_Avoid_: Genre, type

**Level**:
How hard a Clip is to learn: Beginner, Intermediate, or Advanced.
_Avoid_: Difficulty, grade

## Curation

**Draft**:
A Clip proposed by automatic analysis, with a Confidence, not yet visible to visitors.
_Avoid_: Pending, candidate

**Confidence**:
The analysis's own estimate of how likely a Draft's Combo, Style and Level are to be correct.
_Avoid_: Score, certainty

**Published**:
The state of a Clip that appears in the Library: either auto-published because its Confidence reached 0.8, or approved by the Curator.
_Avoid_: Live, active, approved

**Discarded**:
The state of a Draft whose Confidence was below the threshold. It isn't shown to Visitors, but the Curator can still publish it.
_Avoid_: Rejected, deleted

**Curator**:
The project owner, who reviews Drafts and maintains the Move list, Styles and Creators to follow.
_Avoid_: Admin, moderator, reviewer

**Discovery**:
A Curator-triggered search for new Source Videos from trusted Creators and fixed search queries.
_Avoid_: Crawl, scrape, ingest

**Visitor**:
Anyone using the Library. Visitors have no accounts.
_Avoid_: User, client, member
