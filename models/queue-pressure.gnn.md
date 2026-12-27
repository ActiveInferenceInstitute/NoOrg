# Queue pressure and retry timing

## GNNSection
ActInfPOMDP

## GNNVersionAndFlags
GNN v1

## ModelName
Queue pressure

## ModelAnnotation
This synthetic experiment represents a coordinator choosing when to retry.
State 0 means spare capacity and state 1 means congestion. Observation 0 means
prompt service and observation 1 means delay. Action 0 retries at the next
opportunity. Action 1 waits an extra interval before retrying.

The model assumes that a delayed retry gives a congested queue more time to
drain. It omits elapsed waiting cost, cancellations and differences between
agents. All probabilities are illustrative. This model reads no runtime data
and makes no scheduling decisions in NoOrg.

## StateSpaceBlock
s[2,type=float]
o[2,type=int]
u[2,type=int]
A[2,2,type=float]
B[2,2,2,type=float]
C[2,type=float]
D[2,type=float]
t[1,type=int]

## Connections
D>s
s-A
A-o
s-B
u>B
C-o

## InitialParameterization
A={(0.9375, 0.125), (0.0625, 0.875)}
B={((0.75, 0.875), (0.25, 0.625)), ((0.25, 0.125), (0.75, 0.375))}
C={(0.0, -1.0)}
D={(0.75, 0.25)}

## Time
Dynamic
DiscreteTime
ModelTimeHorizon=12

## ActInfOntologyAnnotation
s=HiddenState
o=Observation
u=Action
A=LikelihoodMatrix
B=TransitionMatrix
C=LogPreferenceVector
D=PriorOverHiddenStates
t=Time

## ModelParameters
num_hidden_states: 2
num_obs: 2
num_actions: 2
num_timesteps: 12
b_tensor_order: next_state_previous_state_action

## Footer
Queue pressure experiment, version 1. The time unit is one decision.
