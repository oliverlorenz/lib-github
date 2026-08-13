import type { RestEndpointMethodTypes } from '@octokit/rest';

export type FileToCommit = {
  path: string;
  content: string;
};

export type Blob = {
  path?: string;
  mode?: string;
  type?: string;
  sha?: string;
  size?: number;
  url?: string;
};

export type GetRefResponse = RestEndpointMethodTypes['git']['getRef']['response']['data'];
export type GetTreeResponse = RestEndpointMethodTypes['git']['getTree']['response']['data'];
export type CreateTreeResponse = RestEndpointMethodTypes['git']['createTree']['response']['data'];
export type UpdateBranchResponse = RestEndpointMethodTypes['git']['updateRef']['response']['data'];
export type CreateBlobResponse = RestEndpointMethodTypes['git']['createBlob']['response']['data'];
export type CreateBlobResponseWithPath = CreateBlobResponse & { path: string };
export type GetCommitResponse = RestEndpointMethodTypes['git']['getCommit']['response']['data'];
export type CreateCommitResponse =
  RestEndpointMethodTypes['git']['createCommit']['response']['data'];
export type UpdateRefResponse = RestEndpointMethodTypes['git']['updateRef']['response']['data'];

export type ListNotificationsResponse =
  RestEndpointMethodTypes['activity']['listNotificationsForAuthenticatedUser']['response']['data'];
export type NotificationThread = ListNotificationsResponse[number];

export type ListPullRequestsResponse = RestEndpointMethodTypes['pulls']['list']['response']['data'];
