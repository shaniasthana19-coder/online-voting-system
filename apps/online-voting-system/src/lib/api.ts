// Wraps the generated endpoint callers so every call carries the login token.
import * as raw from 'zitejs/api';
export * from 'zitejs/api';

const KEY = 'ovs_token';
export const getToken = () => localStorage.getItem(KEY) ?? '';
export const setToken = (t: string | null) => (t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY));

function withToken<I extends { token: string }, O>(fn: (input: I) => Promise<O>) {
  return (input: Omit<I, 'token'>) => fn({ ...input, token: getToken() } as I);
}

export const adminDashboard = withToken(raw.adminDashboard);
export const castVote = withToken(raw.castVote);
export const declareElection = withToken(raw.declareElection);
export const deleteCandidate = withToken(raw.deleteCandidate);
export const deleteElection = withToken(raw.deleteElection);
export const deleteVoter = withToken(raw.deleteVoter);
export const getElection = withToken(raw.getElection);
export const getResults = withToken(raw.getResults);
export const listElections = withToken(raw.listElections);
export const listVoters = withToken(raw.listVoters);
export const me = withToken(raw.me);
export const logout = withToken(raw.logout);
export const saveCandidate = withToken(raw.saveCandidate);
export const saveElection = withToken(raw.saveElection);
export const saveVoter = withToken(raw.saveVoter);
export const setElectionStatus = withToken(raw.setElectionStatus);
export const setVoterApproval = withToken(raw.setVoterApproval);
