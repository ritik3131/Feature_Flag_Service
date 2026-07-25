# Feature Flag Service

This context defines environment-specific controls for exposing application features.

## Language

**Feature Flag**:
An environment-scoped control permanently identified by a Flag Key and Environment. The same Flag Key may identify a separate Feature Flag in each Environment.
_Avoid_: Toggle, switch

**Flag Key**:
A stable, human-readable name for a feature whose uniqueness is scoped to an Environment.
_Avoid_: Global key, flag ID

**Environment**:
A client-defined deployment stage in which a Feature Flag has an independent configuration, such as dev, staging, prod, or a later-added stage.
_Avoid_: Stage, tier

**Evaluation Subject**:
A stable identifier for the user or entity whose access to a feature is being evaluated.
_Avoid_: Caller, request ID

**Rollout Cohort**:
The deterministic group to which an Evaluation Subject belongs for one Feature Flag in one Environment.
_Avoid_: Random sample, session

**Enabled State**:
The master state of a Feature Flag. A disabled Feature Flag is unavailable to every Evaluation Subject regardless of its Rollout Percentage.
_Avoid_: Rollout, exposure

**Rollout Percentage**:
The proportion of Evaluation Subjects within a Feature Flag's Rollout Cohorts that receive the feature when its Enabled State is enabled.
_Avoid_: Enabled state, probability

**Evaluation Decision**:
The on-or-off result produced for an Evaluation Subject when its Feature Flag exists. A missing Feature Flag produces no Evaluation Decision.
_Avoid_: Missing-flag default, availability check

**API Client**:
A consuming application or owner that may hold one or more API Credentials.
_Avoid_: Customer, API key

**API Credential**:
A revocable secret belonging to an API Client. Each API Credential has its own request quota.
_Avoid_: Customer, quota owner
