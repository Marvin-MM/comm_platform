import Redis from "ioredis";
import type { ConnectionOptions } from "bullmq";
import { loadConfig, type AppConfig } from "../shared/config/env";
import { createLogger, type Logger } from "../shared/logging/logger";
import {
  createPrismaClient,
  disconnectPrisma,
  type PrismaClient,
} from "../infrastructure/persistence/prisma/client";
import { PrismaUnitOfWork } from "../infrastructure/persistence/prisma/PrismaUnitOfWork";
import { PrismaUserRepository } from "../infrastructure/persistence/prisma/repositories/PrismaUserRepository";
import { PrismaOrgRepository } from "../infrastructure/persistence/prisma/repositories/PrismaOrgRepository";
import { PrismaMembershipRepository } from "../infrastructure/persistence/prisma/repositories/PrismaMembershipRepository";
import { PrismaAuditLogWriter } from "../infrastructure/persistence/prisma/repositories/PrismaAuditLogWriter";
import { SystemClock } from "../infrastructure/clock/SystemClock";
import { UuidV7IdGenerator } from "../infrastructure/id/UuidV7IdGenerator";
import { Argon2PasswordHasher } from "../infrastructure/auth/password/Argon2PasswordHasher";
import { RedisSessionStore } from "../infrastructure/auth/session-store/RedisSessionStore";
import { RedisCacheAdapter } from "../infrastructure/cache/redis-cache-adapter/RedisCacheAdapter";
import { RedisRateLimiter } from "../infrastructure/cache/redis-cache-adapter/RedisRateLimiter";
import { PrismaOutboxWriter } from "../infrastructure/persistence/prisma/repositories/PrismaOutboxWriter";
import { OutboxBackedEventPublisher } from "../infrastructure/outbox/OutboxBackedEventPublisher";
import { PrismaSecurityEventWriter } from "../infrastructure/persistence/prisma/repositories/PrismaSecurityEventWriter";
import { GoogleOAuthProvider } from "../infrastructure/auth/oauth/GoogleOAuthProvider";
import { GitHubOAuthProvider } from "../infrastructure/auth/oauth/GitHubOAuthProvider";
import { RegisterUserUseCase } from "../application/identity/RegisterUserUseCase";
import { LoginUseCase } from "../application/identity/LoginUseCase";
import { LogoutUseCase } from "../application/identity/LogoutUseCase";
import { LogoutAllUseCase } from "../application/identity/LogoutAllUseCase";
import { UpdateProfileUseCase } from "../application/identity/UpdateProfileUseCase";
import { SetLastUsedOrganizationUseCase } from "../application/identity/SetLastUsedOrganizationUseCase";
import { CompleteOAuthLoginUseCase } from "../application/identity/LinkOAuthIdentityUseCase";
import { RegisterOrgUseCase } from "../application/organization/RegisterOrgUseCase";
import { ActivateOrgUseCase } from "../application/organization/ActivateOrgUseCase";
import { SuspendOrgUseCase } from "../application/organization/SuspendOrgUseCase";
import { RejectOrgUseCase } from "../application/organization/RejectOrgUseCase";
import { UpdateOrgProfileUseCase } from "../application/organization/UpdateOrgProfileUseCase";
import { ChangeMemberRoleUseCase } from "../application/organization/ChangeMemberRoleUseCase";
import { RemoveMemberUseCase } from "../application/organization/RemoveMemberUseCase";
import { LeaveOrgUseCase } from "../application/organization/LeaveOrgUseCase";
import { PrismaInvitationRepository } from "../infrastructure/persistence/prisma/repositories/PrismaInvitationRepository";
import { CreateInviteCodeUseCase } from "../application/invitation/CreateInviteCodeUseCase";
import { RedeemInviteCodeUseCase } from "../application/invitation/RedeemInviteCodeUseCase";
import { RevokeInviteCodeUseCase } from "../application/invitation/RevokeInviteCodeUseCase";
import { SendDirectInvitationUseCase } from "../application/invitation/SendDirectInvitationUseCase";
import { AcceptDirectInvitationUseCase } from "../application/invitation/AcceptDirectInvitationUseCase";
import { PrismaChallengeRepository } from "../infrastructure/persistence/prisma/repositories/PrismaChallengeRepository";
import { CreateChallengeUseCase } from "../application/challenge/CreateChallengeUseCase";
import { UpdateChallengeUseCase } from "../application/challenge/UpdateChallengeUseCase";
import { PublishChallengeUseCase } from "../application/challenge/PublishChallengeUseCase";
import { PushChallengeDeadlineUseCase } from "../application/challenge/PushChallengeDeadlineUseCase";
import { ArchiveChallengeUseCase } from "../application/challenge/ArchiveChallengeUseCase";
import { ReconcileChallengeScheduleUseCase } from "../application/challenge/ReconcileChallengeScheduleUseCase";
import { PrismaTeamRepository } from "../infrastructure/persistence/prisma/repositories/PrismaTeamRepository";
import { PrismaSubmissionRepository } from "../infrastructure/persistence/prisma/repositories/PrismaSubmissionRepository";
import { PrismaMediaUploadIntentStore } from "../infrastructure/persistence/prisma/repositories/PrismaMediaUploadIntentStore";
import { PrismaResultSnapshotRepository } from "../infrastructure/persistence/prisma/repositories/PrismaResultSnapshotRepository";
import { RedisRealtimePubSub } from "../infrastructure/realtime/RedisRealtimePubSub";
import { FinalizeSubmissionUseCase } from "../application/submission/FinalizeSubmissionUseCase";
import { ReopenSubmissionUseCase } from "../application/submission/ReopenSubmissionUseCase";
import { CreateMediaUploadIntentUseCase } from "../application/media/CreateMediaUploadIntentUseCase";
import { CompleteMediaUploadUseCase } from "../application/media/CompleteMediaUploadUseCase";
import { PrismaQuotaEnforcer } from "../infrastructure/persistence/prisma/repositories/PrismaQuotaEnforcer";
import { InMemoryMetrics } from "../infrastructure/observability/InMemoryMetrics";
import { NoopCaptchaVerifier } from "../infrastructure/security/NoopCaptchaVerifier";
import { TurnstileCaptchaVerifier } from "../infrastructure/security/TurnstileCaptchaVerifier";
import type { CaptchaVerifier } from "../domain/shared-kernel/ports/CaptchaVerifier";
import type { Metrics } from "../domain/shared-kernel/ports/Metrics";
import type { QuotaEnforcer } from "../domain/shared-kernel/ports/QuotaEnforcer";
import {
  PrismaJudgeAssignmentRepository,
  PrismaLeaderboardReadModel,
  PrismaRubricRepository,
  PrismaScorecardRepository,
  PrismaScoreRepository,
} from "../infrastructure/persistence/prisma/repositories/PrismaJudgingRepositories";
import { PrismaAnnouncementRepository } from "../infrastructure/persistence/prisma/repositories/PrismaAnnouncementRepository";
import { PrismaSupportTicketRepository } from "../infrastructure/persistence/prisma/repositories/PrismaSupportTicketRepository";
import { PrismaAnalyticsReadModel } from "../infrastructure/persistence/prisma/repositories/PrismaAnalyticsReadModel";
import { CloudinaryImageStorage } from "../infrastructure/storage/cloudinary-adapter/CloudinaryImageStorage";
import { CreateTeamUseCase } from "../application/team/CreateTeamUseCase";
import { LeaveTeamUseCase } from "../application/team/LeaveTeamUseCase";
import { TransferTeamLeadUseCase } from "../application/team/TransferTeamLeadUseCase";
import { SetTeamRosterLockUseCase } from "../application/team/SetTeamRosterLockUseCase";
import {
  CreateTeamInvitationUseCase,
  RespondToTeamInvitationUseCase,
  RevokeTeamInvitationUseCase,
} from "../application/team/ManageTeamInvitationsUseCases";
import {
  DecideTeamJoinRequestUseCase,
  RequestToJoinTeamUseCase,
  WithdrawTeamJoinRequestUseCase,
} from "../application/team/ManageTeamJoinRequestsUseCases";
import { CreateSubmissionUseCase } from "../application/submission/CreateSubmissionUseCase";
import { SubmitScoreUseCase } from "../application/judging/SubmitScoreUseCase";
import { SubmitScorecardUseCase } from "../application/judging/SubmitScorecardUseCase";
import { DeclareJudgeConflictUseCase } from "../application/judging/DeclareJudgeConflictUseCase";
import { ConfirmJudgeNoConflictUseCase } from "../application/judging/ConfirmJudgeNoConflictUseCase";
import { ActivateRubricUseCase } from "../application/judging/ActivateRubricUseCase";
import { ReopenScorecardUseCase } from "../application/judging/ReopenScorecardUseCase";
import { RemoveSubmissionMediaUseCase } from "../application/media/RemoveSubmissionMediaUseCase";
import { RecomputeLeaderboardUseCase } from "../application/judging/RecomputeLeaderboardUseCase";
import { CreateAnnouncementUseCase } from "../application/announcement/CreateAnnouncementUseCase";
import { SubmitTicketUseCase } from "../application/support/SubmitTicketUseCase";
import { GetOrgDashboardUseCase } from "../application/analytics/GetOrgDashboardUseCase";
import { PrismaMatchmakingRepository } from "../infrastructure/persistence/prisma/repositories/PrismaMatchmakingRepository";
import { DefineRubricUseCase } from "../application/judging/DefineRubricUseCase";
import { AssignJudgeUseCase } from "../application/judging/AssignJudgeUseCase";
import { PublishResultsUseCase } from "../application/judging/PublishResultsUseCase";
import { PostMatchmakingListingUseCase } from "../application/team/PostMatchmakingListingUseCase";
import { WithdrawMatchmakingListingUseCase } from "../application/team/WithdrawMatchmakingListingUseCase";
import { UpdateTicketStatusUseCase } from "../application/support/UpdateTicketStatusUseCase";
import { PrismaChallengeTrackRepository } from "../infrastructure/persistence/prisma/repositories/PrismaChallengeTrackRepository";
import { CreateChallengeTrackUseCase, UpdateChallengeTrackUseCase, DeleteChallengeTrackUseCase } from "../application/challenge/ManageChallengeTrackUseCase";
import { UpdateSubmissionUseCase } from "../application/submission/UpdateSubmissionUseCase";
import { UpdateAnnouncementUseCase, DeleteAnnouncementUseCase } from "../application/announcement/UpdateAnnouncementUseCase";
import { RemoveTeamMemberUseCase } from "../application/team/RemoveTeamMemberUseCase";
import { ExportPostEventDataUseCase } from "../application/analytics/ExportPostEventDataUseCase";
import { RedisExportJobStatusStore } from "../application/analytics/ExportJobStatusStore";
import { PrismaVerificationChallengeRepository } from "../infrastructure/persistence/prisma/repositories/PrismaVerificationChallengeRepository";
import { PrismaEmailDeliverySecretStore } from "../infrastructure/persistence/prisma/repositories/PrismaEmailDeliverySecretStore";
import { RequestEmailVerificationCodeUseCase } from "../application/identity/RequestEmailVerificationCodeUseCase";
import { VerifyEmailCodeUseCase } from "../application/identity/VerifyEmailCodeUseCase";
import { RequestPasswordResetCodeUseCase } from "../application/identity/RequestPasswordResetCodeUseCase";
import { VerifyPasswordResetCodeUseCase } from "../application/identity/VerifyPasswordResetCodeUseCase";
import { CompletePasswordResetWithGrantUseCase } from "../application/identity/CompletePasswordResetWithGrantUseCase";
import { VerificationAbuseGuard } from "../application/identity/VerificationAbuseGuard";
import { PasswordPolicy } from "../application/identity/PasswordPolicy";
import { RecentAuthGuard } from "../application/identity/RecentAuthGuard";
import { ChangePasswordUseCase } from "../application/identity/ChangePasswordUseCase";
import { RequestEmailChangeUseCase } from "../application/identity/RequestEmailChangeUseCase";
import { ConfirmEmailChangeUseCase } from "../application/identity/ConfirmEmailChangeUseCase";
import {
  LinkOAuthProviderUseCase,
  UnlinkOAuthProviderUseCase,
} from "../application/identity/LinkOAuthProviderUseCase";
import {
  AdminRevokeUserSessionsUseCase,
  ListMySessionsUseCase,
  RevokeMySessionUseCase,
} from "../application/identity/ManageSessionsUseCases";
import { RetentionPolicy } from "../application/privacy/RetentionPolicy";
import {
  CancelAccountDeletionUseCase,
  PseudonymizeUserUseCase,
  RequestAccountDeletionUseCase,
} from "../application/privacy/ManageAccountDeletionUseCases";
import { CloseOrgUseCase } from "../application/organization/CloseOrgUseCase";
import { PrismaRetentionStore } from "../infrastructure/persistence/prisma/repositories/PrismaRetentionStore";
import { PrismaJudgingPolicyRepository } from "../infrastructure/persistence/prisma/repositories/PrismaJudgingPolicyRepository";
import { PrismaEmailDeliveryEventStore } from "../infrastructure/persistence/prisma/repositories/PrismaEmailDeliveryEventStore";
import { CaptureEmailSender } from "../infrastructure/email/capture-adapter/CaptureEmailSender";
import {
  ActivateJudgingPolicyUseCase,
  DefineJudgingPolicyUseCase,
} from "../application/judging/ManageJudgingPolicyUseCases";
import type { CompromisedPasswordChecker } from "../domain/identity/ports/CompromisedPasswordChecker";
import { HibpCompromisedPasswordChecker } from "../infrastructure/security/HibpCompromisedPasswordChecker";
import {
  BlocklistCompromisedPasswordChecker,
  NoopCompromisedPasswordChecker,
} from "../infrastructure/security/BlocklistCompromisedPasswordChecker";
import { PrismaParticipationRepository } from "../infrastructure/persistence/prisma/repositories/PrismaParticipationRepository";
import { PrismaChallengeRoundRepository } from "../infrastructure/persistence/prisma/repositories/PrismaChallengeRoundRepository";
import { RegisterForChallengeUseCase } from "../application/participation/RegisterForChallengeUseCase";
import { WithdrawRegistrationUseCase } from "../application/participation/WithdrawRegistrationUseCase";
import { DecideRegistrationUseCase } from "../application/participation/DecideRegistrationUseCase";
import { PrismaRegistrationDefinitionRepository } from "../infrastructure/persistence/prisma/repositories/PrismaRegistrationDefinitionRepository";
import {
  ConfigureRegistrationUseCase,
  GetRegistrationConfigurationUseCase,
} from "../application/participation/ManageRegistrationConfigurationUseCases";
import { GetChallengePublishReadinessUseCase } from "../application/challenge/GetChallengePublishReadinessUseCase";
import { ManageChallengeRoundUseCase } from "../application/challenge/ManageChallengeRoundUseCase";
import { GetScorecardsUseCase } from "../application/judging/GetScorecardsUseCase";
import { PrepareResultsUseCase } from "../application/judging/PrepareResultsUseCase";
import { GetSubmissionReceiptUseCase } from "../application/submission/GetSubmissionReceiptUseCase";
import { GetTeamSubmissionUseCase } from "../application/submission/GetTeamSubmissionUseCase";
import { PrismaMyWorkQuery } from "../infrastructure/persistence/prisma/queries/PrismaMyWorkQuery";
import { GetMyWorkUseCase } from "../application/work/GetMyWorkUseCase";
import { PreviewDeadlineChangeUseCase } from "../application/challenge/PreviewDeadlineChangeUseCase";
import { BlindJudgingPolicy } from "../application/judging/BlindJudgingPolicy";
import { PrismaDeadlineImpactQuery } from "../infrastructure/persistence/prisma/queries/PrismaDeadlineImpactQuery";
import { PrismaNotificationRepository } from "../infrastructure/persistence/prisma/repositories/PrismaNotificationRepository";
import { PrismaNotificationAudienceQuery } from "../infrastructure/persistence/prisma/queries/PrismaNotificationAudienceQuery";
import { NotificationFanout } from "../application/notification/NotificationFanout";
import {
  ListMyNotificationsUseCase,
  CountUnreadNotificationsUseCase,
  MarkNotificationReadUseCase,
  MarkAllNotificationsReadUseCase,
} from "../application/notification/ManageNotificationUseCases";
import { PrismaSavedChallengeRepository } from "../infrastructure/persistence/prisma/repositories/PrismaSavedChallengeRepository";
import {
  ListSavedChallengesUseCase,
  SaveChallengeUseCase,
  UnsaveChallengeUseCase,
} from "../application/engagement/ManageSavedChallengesUseCases";
import {
  PrismaChallengePrizeRepository,
  PrismaChallengeFaqRepository,
} from "../infrastructure/persistence/prisma/repositories/PrismaChallengeContentRepository";
import {
  ListChallengePrizesUseCase,
  UpsertChallengePrizeUseCase,
  DeleteChallengePrizeUseCase,
  ListChallengeFaqsUseCase,
  UpsertChallengeFaqUseCase,
  DeleteChallengeFaqUseCase,
} from "../application/challenge/ManageChallengeContentUseCases";

export interface AppContainer {
  readonly config: AppConfig;
  readonly logger: Logger;
  readonly prisma: PrismaClient;
  readonly cacheRedis: Redis;
  readonly sessionRedis: Redis;
  readonly queueRedis: Redis;
  readonly queueConnection: ConnectionOptions;
  readonly clock: SystemClock;
  readonly idGenerator: UuidV7IdGenerator;
  readonly unitOfWork: PrismaUnitOfWork;
  readonly userRepository: PrismaUserRepository;
  readonly orgRepository: PrismaOrgRepository;
  readonly membershipRepository: PrismaMembershipRepository;
  readonly auditLogWriter: PrismaAuditLogWriter;
  readonly passwordHasher: Argon2PasswordHasher;
  readonly sessionStore: RedisSessionStore;
  readonly cache: RedisCacheAdapter;
  readonly rateLimiter: RedisRateLimiter;
  readonly quotaEnforcer: QuotaEnforcer;
  readonly metrics: Metrics;
  readonly captchaVerifier: CaptchaVerifier;
  readonly eventPublisher: OutboxBackedEventPublisher;
  readonly outboxWriter: PrismaOutboxWriter;
  readonly securityEventWriter: PrismaSecurityEventWriter;
  readonly googleOAuth: GoogleOAuthProvider;
  readonly githubOAuth: GitHubOAuthProvider;
  readonly registerUser: RegisterUserUseCase;
  readonly login: LoginUseCase;
  readonly logout: LogoutUseCase;
  readonly logoutAll: LogoutAllUseCase;
  readonly updateProfile: UpdateProfileUseCase;
  readonly setLastUsedOrganization: SetLastUsedOrganizationUseCase;
  readonly verificationChallengeRepository: PrismaVerificationChallengeRepository;
  readonly emailDeliverySecretStore: PrismaEmailDeliverySecretStore;
  readonly requestEmailVerificationCode: RequestEmailVerificationCodeUseCase;
  readonly verifyEmailCode: VerifyEmailCodeUseCase;
  readonly requestPasswordResetCode: RequestPasswordResetCodeUseCase;
  readonly verifyPasswordResetCode: VerifyPasswordResetCodeUseCase;
  readonly completePasswordResetWithGrant: CompletePasswordResetWithGrantUseCase;
  readonly completeOAuthLogin: CompleteOAuthLoginUseCase;
  readonly passwordPolicy: PasswordPolicy;
  readonly recentAuthGuard: RecentAuthGuard;
  readonly changePassword: ChangePasswordUseCase;
  readonly requestEmailChange: RequestEmailChangeUseCase;
  readonly confirmEmailChange: ConfirmEmailChangeUseCase;
  readonly linkOAuthProvider: LinkOAuthProviderUseCase;
  readonly unlinkOAuthProvider: UnlinkOAuthProviderUseCase;
  readonly listMySessions: ListMySessionsUseCase;
  readonly revokeMySession: RevokeMySessionUseCase;
  readonly adminRevokeUserSessions: AdminRevokeUserSessionsUseCase;
  readonly emailDeliveryEventStore: PrismaEmailDeliveryEventStore;
  readonly captureEmailSender: CaptureEmailSender | null;
  readonly retentionStore: PrismaRetentionStore;
  readonly retentionPolicy: RetentionPolicy;
  readonly requestAccountDeletion: RequestAccountDeletionUseCase;
  readonly cancelAccountDeletion: CancelAccountDeletionUseCase;
  readonly pseudonymizeUser: PseudonymizeUserUseCase;
  readonly closeOrg: CloseOrgUseCase;
  readonly registerOrg: RegisterOrgUseCase;
  readonly activateOrg: ActivateOrgUseCase;
  readonly suspendOrg: SuspendOrgUseCase;
  readonly rejectOrg: RejectOrgUseCase;
  readonly updateOrgProfile: UpdateOrgProfileUseCase;
  readonly changeMemberRole: ChangeMemberRoleUseCase;
  readonly removeMember: RemoveMemberUseCase;
  readonly leaveOrg: LeaveOrgUseCase;
  readonly invitationRepository: PrismaInvitationRepository;
  readonly createInviteCode: CreateInviteCodeUseCase;
  readonly redeemInviteCode: RedeemInviteCodeUseCase;
  readonly revokeInviteCode: RevokeInviteCodeUseCase;
  readonly sendDirectInvitation: SendDirectInvitationUseCase;
  readonly acceptDirectInvitation: AcceptDirectInvitationUseCase;
  readonly challengeRepository: PrismaChallengeRepository;
  readonly createChallenge: CreateChallengeUseCase;
  readonly updateChallenge: UpdateChallengeUseCase;
  readonly publishChallenge: PublishChallengeUseCase;
  readonly pushChallengeDeadline: PushChallengeDeadlineUseCase;
  readonly archiveChallenge: ArchiveChallengeUseCase;
  readonly reconcileChallengeSchedule: ReconcileChallengeScheduleUseCase;
  readonly teamRepository: PrismaTeamRepository;
  readonly submissionRepository: PrismaSubmissionRepository;
  readonly mediaUploadIntentStore: PrismaMediaUploadIntentStore;
  readonly resultSnapshotRepository: PrismaResultSnapshotRepository;
  readonly realtimePubSub: RedisRealtimePubSub;
  readonly realtimeRedis: Redis;
  readonly rubricRepository: PrismaRubricRepository;
  readonly scoreRepository: PrismaScoreRepository;
  readonly scorecardRepository: PrismaScorecardRepository;
  readonly leaderboardReadModel: PrismaLeaderboardReadModel;
  readonly judgeAssignmentRepository: PrismaJudgeAssignmentRepository;
  readonly announcementRepository: PrismaAnnouncementRepository;
  readonly supportTicketRepository: PrismaSupportTicketRepository;
  readonly analyticsReadModel: PrismaAnalyticsReadModel;
  readonly imageStorage: CloudinaryImageStorage;
  readonly createTeam: CreateTeamUseCase;
  readonly leaveTeam: LeaveTeamUseCase;
  readonly transferTeamLead: TransferTeamLeadUseCase;
  readonly setTeamRosterLock: SetTeamRosterLockUseCase;
  readonly createTeamInvitation: CreateTeamInvitationUseCase;
  readonly respondToTeamInvitation: RespondToTeamInvitationUseCase;
  readonly revokeTeamInvitation: RevokeTeamInvitationUseCase;
  readonly requestToJoinTeam: RequestToJoinTeamUseCase;
  readonly decideTeamJoinRequest: DecideTeamJoinRequestUseCase;
  readonly withdrawTeamJoinRequest: WithdrawTeamJoinRequestUseCase;
  readonly createSubmission: CreateSubmissionUseCase;
  readonly finalizeSubmission: FinalizeSubmissionUseCase;
  readonly reopenSubmission: ReopenSubmissionUseCase;
  readonly createMediaUploadIntent: CreateMediaUploadIntentUseCase;
  readonly completeMediaUpload: CompleteMediaUploadUseCase;
  readonly submitScore: SubmitScoreUseCase;
  readonly submitScorecard: SubmitScorecardUseCase;
  readonly declareJudgeConflict: DeclareJudgeConflictUseCase;
  readonly confirmJudgeNoConflict: ConfirmJudgeNoConflictUseCase;
  readonly activateRubric: ActivateRubricUseCase;
  readonly reopenScorecard: ReopenScorecardUseCase;
  readonly removeSubmissionMedia: RemoveSubmissionMediaUseCase;
  readonly recomputeLeaderboard: RecomputeLeaderboardUseCase;
  readonly createAnnouncement: CreateAnnouncementUseCase;
  readonly submitTicket: SubmitTicketUseCase;
  readonly getOrgDashboard: GetOrgDashboardUseCase;
  readonly matchmakingRepository: PrismaMatchmakingRepository;
  readonly defineRubric: DefineRubricUseCase;
  readonly assignJudge: AssignJudgeUseCase;
  readonly publishResults: PublishResultsUseCase;
  readonly postMatchmakingListing: PostMatchmakingListingUseCase;
  readonly withdrawMatchmakingListing: WithdrawMatchmakingListingUseCase;
  readonly updateTicketStatus: UpdateTicketStatusUseCase;
  readonly challengeTrackRepository: PrismaChallengeTrackRepository;
  readonly createChallengeTrack: CreateChallengeTrackUseCase;
  readonly updateChallengeTrack: UpdateChallengeTrackUseCase;
  readonly deleteChallengeTrack: DeleteChallengeTrackUseCase;
  readonly updateSubmission: UpdateSubmissionUseCase;
  readonly updateAnnouncement: UpdateAnnouncementUseCase;
  readonly deleteAnnouncement: DeleteAnnouncementUseCase;
  readonly removeTeamMember: RemoveTeamMemberUseCase;
  readonly exportPostEventData: ExportPostEventDataUseCase;
  readonly exportJobStatusStore: RedisExportJobStatusStore;
  readonly participationRepository: PrismaParticipationRepository;
  readonly registrationDefinitionRepository: PrismaRegistrationDefinitionRepository;
  readonly challengeRoundRepository: PrismaChallengeRoundRepository;
  readonly configureRegistration: ConfigureRegistrationUseCase;
  readonly getRegistrationConfiguration: GetRegistrationConfigurationUseCase;
  readonly getChallengePublishReadiness: GetChallengePublishReadinessUseCase;
  readonly manageChallengeRound: ManageChallengeRoundUseCase;
  readonly getScorecards: GetScorecardsUseCase;
  readonly prepareResults: PrepareResultsUseCase;
  readonly judgingPolicyRepository: PrismaJudgingPolicyRepository;
  readonly defineJudgingPolicy: DefineJudgingPolicyUseCase;
  readonly activateJudgingPolicy: ActivateJudgingPolicyUseCase;
  readonly getSubmissionReceipt: GetSubmissionReceiptUseCase;
  readonly getTeamSubmission: GetTeamSubmissionUseCase;
  readonly getMyWork: GetMyWorkUseCase;
  readonly registerForChallenge: RegisterForChallengeUseCase;
  readonly withdrawRegistration: WithdrawRegistrationUseCase;
  readonly decideRegistration: DecideRegistrationUseCase;
  readonly previewDeadlineChange: PreviewDeadlineChangeUseCase;
  readonly blindJudgingPolicy: BlindJudgingPolicy;
  readonly notificationRepository: PrismaNotificationRepository;
  readonly notificationFanout: NotificationFanout;
  readonly listMyNotifications: ListMyNotificationsUseCase;
  readonly countUnreadNotifications: CountUnreadNotificationsUseCase;
  readonly markNotificationRead: MarkNotificationReadUseCase;
  readonly markAllNotificationsRead: MarkAllNotificationsReadUseCase;
  readonly listSavedChallenges: ListSavedChallengesUseCase;
  readonly saveChallenge: SaveChallengeUseCase;
  readonly unsaveChallenge: UnsaveChallengeUseCase;
  readonly listChallengePrizes: ListChallengePrizesUseCase;
  readonly upsertChallengePrize: UpsertChallengePrizeUseCase;
  readonly deleteChallengePrize: DeleteChallengePrizeUseCase;
  readonly listChallengeFaqs: ListChallengeFaqsUseCase;
  readonly upsertChallengeFaq: UpsertChallengeFaqUseCase;
  readonly deleteChallengeFaq: DeleteChallengeFaqUseCase;
  dispose(): Promise<void>;
}

export function createContainer(env: NodeJS.ProcessEnv = process.env): AppContainer {
  const config = loadConfig(env);
  const logger = createLogger(config);
  const prisma = createPrismaClient(config.DATABASE_URL);

  const cacheRedis = createRedisClient(config.REDIS_CACHE_URL);
  const sessionRedis = createRedisClient(config.REDIS_SESSION_URL);
  const queueRedis = createRedisClient(config.REDIS_QUEUE_URL);
  const realtimeRedis = createRedisClient(config.REDIS_REALTIME_URL);
  const realtimeSubscriber = createRedisClient(config.REDIS_REALTIME_URL);
  const realtimePubSub = new RedisRealtimePubSub(realtimeRedis, realtimeSubscriber);

  const queueConnection: ConnectionOptions = {
    url: config.REDIS_QUEUE_URL,
    maxRetriesPerRequest: null,
  };

  const clock = new SystemClock();
  const idGenerator = new UuidV7IdGenerator();
  // Constructed before the unit of work, which reports transaction retries and
  // serialization failures through it (§22.2).
  const metrics = new InMemoryMetrics();
  const unitOfWork = new PrismaUnitOfWork(prisma, metrics);
  const userRepository = new PrismaUserRepository(prisma, idGenerator);
  const orgRepository = new PrismaOrgRepository(prisma);
  const membershipRepository = new PrismaMembershipRepository(prisma);
  const auditLogWriter = new PrismaAuditLogWriter(prisma);
  const passwordHasher = new Argon2PasswordHasher({
    memoryCost: config.ARGON2_MEMORY_COST,
    timeCost: config.ARGON2_TIME_COST,
    parallelism: config.ARGON2_PARALLELISM,
  });
  const sessionStore = new RedisSessionStore(sessionRedis, idGenerator);
  const rateLimiter = new RedisRateLimiter(cacheRedis, clock);
  const cache = new RedisCacheAdapter(cacheRedis, logger, metrics, {
    singleFlightLeaseMs: config.CACHE_SINGLEFLIGHT_LEASE_MS,
    singleFlightWaitMs: config.CACHE_SINGLEFLIGHT_WAIT_MS,
    negativeTtlSeconds: config.CACHE_PUBLIC_NEGATIVE_TTL_SECONDS,
  });
  const quotaEnforcer = new PrismaQuotaEnforcer(prisma, {
    challengesPerOrg: config.QUOTA_CHALLENGES_PER_ORG,
    teamsPerChallenge: config.QUOTA_TEAMS_PER_CHALLENGE,
    activeMediaIntentsPerUser: config.QUOTA_ACTIVE_MEDIA_INTENTS_PER_USER,
    announcementsPerOrgDay: config.QUOTA_ANNOUNCEMENTS_PER_ORG_DAY,
  });
  const captchaVerifier: CaptchaVerifier =
    config.CAPTCHA_PROVIDER === "turnstile" &&
    config.CAPTCHA_SECRET &&
    config.CAPTCHA_SECRET.length >= 10
      ? new TurnstileCaptchaVerifier(config.CAPTCHA_SECRET, logger)
      : new NoopCaptchaVerifier();
  const outboxWriter = new PrismaOutboxWriter(prisma, idGenerator, clock);
  const eventPublisher = new OutboxBackedEventPublisher(outboxWriter);
  const securityEventWriter = new PrismaSecurityEventWriter(prisma, idGenerator, clock);
  const googleOAuth = new GoogleOAuthProvider({
    clientId: config.GOOGLE_CLIENT_ID,
    clientSecret: config.GOOGLE_CLIENT_SECRET,
    redirectUri: config.GOOGLE_REDIRECT_URI,
  });
  const githubOAuth = new GitHubOAuthProvider({
    clientId: config.GITHUB_CLIENT_ID,
    clientSecret: config.GITHUB_CLIENT_SECRET,
    redirectUri: config.GITHUB_REDIRECT_URI,
  });

  // §9.3 — one breach-check adapter, one policy, shared by every password write path.
  const compromisedPasswordChecker: CompromisedPasswordChecker =
    config.PASSWORD_BREACH_CHECK === "hibp"
      ? new HibpCompromisedPasswordChecker(
          logger,
          metrics,
          {
            timeoutMs: config.PASSWORD_BREACH_TIMEOUT_MS,
            minimumOccurrences: config.PASSWORD_BREACH_MIN_OCCURRENCES,
            cacheTtlSeconds: config.PASSWORD_BREACH_CACHE_TTL_SECONDS,
          },
          cache,
        )
      : config.PASSWORD_BREACH_CHECK === "blocklist"
        ? new BlocklistCompromisedPasswordChecker(metrics)
        : new NoopCompromisedPasswordChecker();
  const passwordPolicy = new PasswordPolicy(compromisedPasswordChecker);
  const recentAuthGuard = new RecentAuthGuard(
    passwordHasher,
    config.RECENT_AUTH_WINDOW_SECONDS,
  );

  const registerUser = new RegisterUserUseCase(
    userRepository,
    passwordHasher,
    unitOfWork,
    clock,
    idGenerator,
    passwordPolicy,
  );
  const login = new LoginUseCase(
    userRepository,
    passwordHasher,
    sessionStore,
    unitOfWork,
    clock,
  );
  const logout = new LogoutUseCase(sessionStore);
  const logoutAll = new LogoutAllUseCase(sessionStore);
  const updateProfile = new UpdateProfileUseCase(userRepository, unitOfWork, clock);
  const setLastUsedOrganization = new SetLastUsedOrganizationUseCase(
    sessionStore,
    membershipRepository,
    unitOfWork,
    clock,
  );
  const verificationChallengeRepository = new PrismaVerificationChallengeRepository(prisma);
  const emailDeliverySecretStore = new PrismaEmailDeliverySecretStore(
    prisma,
    config.EMAIL_DELIVERY_ENCRYPTION_SECRET,
    config.EMAIL_DELIVERY_KEY_VERSION,
  );
  const verificationAbuseGuard = new VerificationAbuseGuard(
    rateLimiter,
    {
      resendSeconds: config.CODE_RATE_RESEND_SECONDS,
      requestIdentifier15m: config.CODE_RATE_REQUEST_IDENTIFIER_15M,
      requestIdentifierDay: config.CODE_RATE_REQUEST_IDENTIFIER_DAY,
      requestIp15m: config.CODE_RATE_REQUEST_IP_15M,
      requestIpDay: config.CODE_RATE_REQUEST_IP_DAY,
      requestSession15m: config.CODE_RATE_REQUEST_SESSION_15M,
      requestGlobal15m: config.CODE_RATE_REQUEST_GLOBAL_15M,
      attemptChallenge15m: config.CODE_RATE_ATTEMPT_CHALLENGE_15M,
      attemptIdentifier15m: config.CODE_RATE_ATTEMPT_IDENTIFIER_15M,
      attemptIdentifierDay: config.CODE_RATE_ATTEMPT_IDENTIFIER_DAY,
      attemptIp15m: config.CODE_RATE_ATTEMPT_IP_15M,
      attemptIpDay: config.CODE_RATE_ATTEMPT_IP_DAY,
      attemptSession15m: config.CODE_RATE_ATTEMPT_SESSION_15M,
      attemptGlobal15m: config.CODE_RATE_ATTEMPT_GLOBAL_15M,
    },
    config.CODE_DIGEST_SECRET,
  );
  const requestEmailVerificationCode = new RequestEmailVerificationCodeUseCase(
    userRepository,
    verificationChallengeRepository,
    emailDeliverySecretStore,
    outboxWriter,
    verificationAbuseGuard,
    unitOfWork,
    clock,
    idGenerator,
    config.CODE_DIGEST_SECRET,
    config.CODE_DIGEST_KEY_VERSION,
  );
  const verifyEmailCode = new VerifyEmailCodeUseCase(
    userRepository,
    verificationChallengeRepository,
    unitOfWork,
    clock,
    config.CODE_DIGEST_SECRET,
    verificationAbuseGuard,
  );
  const requestPasswordResetCode = new RequestPasswordResetCodeUseCase(
    userRepository,
    verificationChallengeRepository,
    emailDeliverySecretStore,
    outboxWriter,
    verificationAbuseGuard,
    unitOfWork,
    clock,
    idGenerator,
    config.CODE_DIGEST_SECRET,
    config.CODE_DIGEST_KEY_VERSION,
  );
  const verifyPasswordResetCode = new VerifyPasswordResetCodeUseCase(
    verificationChallengeRepository,
    unitOfWork,
    clock,
    idGenerator,
    config.CODE_DIGEST_SECRET,
    config.CODE_DIGEST_KEY_VERSION,
    verificationAbuseGuard,
  );
  const completePasswordResetWithGrant = new CompletePasswordResetWithGrantUseCase(
    userRepository,
    verificationChallengeRepository,
    sessionStore,
    passwordHasher,
    outboxWriter,
    unitOfWork,
    clock,
    passwordPolicy,
  );
  const completeOAuthLogin = new CompleteOAuthLoginUseCase(
    userRepository,
    sessionStore,
    unitOfWork,
    clock,
    idGenerator,
  );
  const changePassword = new ChangePasswordUseCase(
    userRepository,
    verificationChallengeRepository,
    sessionStore,
    passwordHasher,
    securityEventWriter,
    outboxWriter,
    unitOfWork,
    clock,
    passwordPolicy,
  );
  const requestEmailChange = new RequestEmailChangeUseCase(
    userRepository,
    verificationChallengeRepository,
    emailDeliverySecretStore,
    securityEventWriter,
    outboxWriter,
    verificationAbuseGuard,
    recentAuthGuard,
    unitOfWork,
    clock,
    idGenerator,
    config.CODE_DIGEST_SECRET,
    config.CODE_DIGEST_KEY_VERSION,
  );
  const confirmEmailChange = new ConfirmEmailChangeUseCase(
    userRepository,
    verificationChallengeRepository,
    sessionStore,
    securityEventWriter,
    outboxWriter,
    verificationAbuseGuard,
    unitOfWork,
    clock,
    config.CODE_DIGEST_SECRET,
  );
  const linkOAuthProvider = new LinkOAuthProviderUseCase(
    userRepository,
    securityEventWriter,
    unitOfWork,
    clock,
  );
  const unlinkOAuthProvider = new UnlinkOAuthProviderUseCase(
    userRepository,
    securityEventWriter,
    recentAuthGuard,
    unitOfWork,
    clock,
  );
  const listMySessions = new ListMySessionsUseCase(sessionStore);
  const revokeMySession = new RevokeMySessionUseCase(
    sessionStore,
    securityEventWriter,
    unitOfWork,
  );
  const adminRevokeUserSessions = new AdminRevokeUserSessionsUseCase(
    userRepository,
    sessionStore,
    securityEventWriter,
    auditLogWriter,
    unitOfWork,
    clock,
    idGenerator,
  );

  // §20.3 — retention & deletion
  const emailDeliveryEventStore = new PrismaEmailDeliveryEventStore(unitOfWork);
  /**
   * Non-null only when `EMAIL_TRANSPORT=capture`, which production config validation
   * refuses. Lets the whole delivery pipeline be exercised without a live credential.
   */
  const captureEmailSender =
    config.EMAIL_TRANSPORT === "capture"
      ? new CaptureEmailSender(cacheRedis, logger, config.EMAIL_CAPTURE_TTL_SECONDS)
      : null;
  const retentionStore = new PrismaRetentionStore(prisma);
  const retentionPolicy = new RetentionPolicy({
    accountDeletionGraceDays: config.RETENTION_ACCOUNT_DELETION_GRACE_DAYS,
    verificationChallengeDays: config.RETENTION_CONSUMED_CHALLENGE_DAYS,
    resetGrantDays: config.RETENTION_CONSUMED_CHALLENGE_DAYS,
    securityEventDays: config.RETENTION_SECURITY_EVENT_DAYS,
    publishedOutboxDays: config.RETENTION_PUBLISHED_OUTBOX_DAYS,
    auditEntryDays: config.RETENTION_AUDIT_DAYS,
    supportTicketDays: config.RETENTION_SUPPORT_TICKET_DAYS,
    emailDeliveryEventDays: config.RETENTION_EMAIL_DELIVERY_EVENT_DAYS,
    sweepBatchSize: config.RETENTION_SWEEP_BATCH_SIZE,
  });
  const requestAccountDeletion = new RequestAccountDeletionUseCase(
    userRepository,
    securityEventWriter,
    outboxWriter,
    recentAuthGuard,
    retentionPolicy,
    unitOfWork,
    clock,
  );
  const cancelAccountDeletion = new CancelAccountDeletionUseCase(
    userRepository,
    securityEventWriter,
    unitOfWork,
    clock,
  );
  const pseudonymizeUser = new PseudonymizeUserUseCase(
    userRepository,
    sessionStore,
    retentionStore,
    securityEventWriter,
    auditLogWriter,
    unitOfWork,
    clock,
    idGenerator,
  );
  const registerOrg = new RegisterOrgUseCase(
    userRepository,
    orgRepository,
    membershipRepository,
    unitOfWork,
    clock,
    idGenerator,
  );
  const activateOrg = new ActivateOrgUseCase(
    orgRepository,
    userRepository,
    auditLogWriter,
    outboxWriter,
    unitOfWork,
    clock,
    idGenerator,
  );
  const suspendOrg = new SuspendOrgUseCase(
    orgRepository,
    userRepository,
    auditLogWriter,
    outboxWriter,
    unitOfWork,
    clock,
    idGenerator,
  );
  const closeOrg = new CloseOrgUseCase(
    orgRepository,
    userRepository,
    auditLogWriter,
    outboxWriter,
    unitOfWork,
    clock,
    idGenerator,
  );
  const rejectOrg = new RejectOrgUseCase(
    orgRepository,
    userRepository,
    auditLogWriter,
    outboxWriter,
    unitOfWork,
    clock,
    idGenerator,
  );
  const updateOrgProfile = new UpdateOrgProfileUseCase(
    orgRepository,
    membershipRepository,
    unitOfWork,
    clock,
  );
  const changeMemberRole = new ChangeMemberRoleUseCase(
    membershipRepository,
    auditLogWriter,
    unitOfWork,
    clock,
    idGenerator,
  );
  const removeMember = new RemoveMemberUseCase(
    membershipRepository,
    auditLogWriter,
    unitOfWork,
    clock,
    idGenerator,
  );
  const leaveOrg = new LeaveOrgUseCase(
    membershipRepository,
    auditLogWriter,
    unitOfWork,
    clock,
    idGenerator,
  );

  const invitationRepository = new PrismaInvitationRepository(prisma);
  const createInviteCode = new CreateInviteCodeUseCase(
    invitationRepository,
    membershipRepository,
    orgRepository,
    auditLogWriter,
    unitOfWork,
    clock,
    idGenerator,
  );
  const redeemInviteCode = new RedeemInviteCodeUseCase(
    invitationRepository,
    orgRepository,
    userRepository,
    auditLogWriter,
    unitOfWork,
    clock,
    idGenerator,
  );
  const revokeInviteCode = new RevokeInviteCodeUseCase(
    invitationRepository,
    membershipRepository,
    auditLogWriter,
    unitOfWork,
    clock,
    idGenerator,
  );
  const sendDirectInvitation = new SendDirectInvitationUseCase(
    invitationRepository,
    membershipRepository,
    orgRepository,
    emailDeliverySecretStore,
    outboxWriter,
    unitOfWork,
    clock,
    idGenerator,
  );

  const challengeRepository = new PrismaChallengeRepository(prisma);
  const challengeRoundRepository = new PrismaChallengeRoundRepository(prisma);
  const participationRepository = new PrismaParticipationRepository(prisma);
  const registrationDefinitionRepository =
    new PrismaRegistrationDefinitionRepository(prisma);
  const createChallenge = new CreateChallengeUseCase(
    challengeRepository,
    challengeRoundRepository,
    membershipRepository,
    orgRepository,
    quotaEnforcer,
    unitOfWork,
    clock,
    idGenerator,
  );
  const updateChallenge = new UpdateChallengeUseCase(
    challengeRepository, membershipRepository, unitOfWork, clock,
  );
  const publishChallenge = new PublishChallengeUseCase(
    challengeRepository, challengeRoundRepository, registrationDefinitionRepository, membershipRepository, auditLogWriter, outboxWriter, unitOfWork, clock, idGenerator,
  );
  const pushChallengeDeadline = new PushChallengeDeadlineUseCase(
    challengeRepository, membershipRepository, auditLogWriter, outboxWriter, unitOfWork, clock, idGenerator,
  );
  const archiveChallenge = new ArchiveChallengeUseCase(
    challengeRepository, membershipRepository, auditLogWriter, unitOfWork, clock, idGenerator,
  );
  const reconcileChallengeSchedule = new ReconcileChallengeScheduleUseCase(
    challengeRepository,
    outboxWriter,
    unitOfWork,
    clock,
  );

  const acceptDirectInvitation = new AcceptDirectInvitationUseCase(
    invitationRepository,
    userRepository,
    orgRepository,
    auditLogWriter,
    unitOfWork,
    clock,
    idGenerator,
  );

  const teamRepository = new PrismaTeamRepository(prisma);
  const submissionRepository = new PrismaSubmissionRepository(prisma);
  const mediaUploadIntentStore = new PrismaMediaUploadIntentStore(prisma);
  const resultSnapshotRepository = new PrismaResultSnapshotRepository(prisma);
  const rubricRepository = new PrismaRubricRepository(prisma);
  const scoreRepository = new PrismaScoreRepository(prisma);
  const scorecardRepository = new PrismaScorecardRepository(prisma);
  const getScorecards = new GetScorecardsUseCase(
    scorecardRepository,
    membershipRepository,
    unitOfWork,
  );
  const leaderboardReadModel = new PrismaLeaderboardReadModel(prisma);
  const judgeAssignmentRepository = new PrismaJudgeAssignmentRepository(prisma);
  const judgingPolicyRepository = new PrismaJudgingPolicyRepository(prisma);
  const prepareResults = new PrepareResultsUseCase(
    rubricRepository,
    scorecardRepository,
    judgeAssignmentRepository,
    membershipRepository,
    unitOfWork,
    judgingPolicyRepository,
    submissionRepository,
  );
  const defineJudgingPolicy = new DefineJudgingPolicyUseCase(
    judgingPolicyRepository,
    challengeRoundRepository,
    membershipRepository,
    auditLogWriter,
    unitOfWork,
    clock,
    idGenerator,
  );
  const activateJudgingPolicy = new ActivateJudgingPolicyUseCase(
    judgingPolicyRepository,
    rubricRepository,
    scorecardRepository,
    membershipRepository,
    auditLogWriter,
    unitOfWork,
    clock,
    idGenerator,
  );
  const announcementRepository = new PrismaAnnouncementRepository(prisma);
  const supportTicketRepository = new PrismaSupportTicketRepository(prisma);
  const analyticsReadModel = new PrismaAnalyticsReadModel(prisma);
  const myWorkQuery = new PrismaMyWorkQuery();
  const getMyWork = new GetMyWorkUseCase(myWorkQuery, unitOfWork);

  const previewDeadlineChange = new PreviewDeadlineChangeUseCase(
    challengeRepository,
    membershipRepository,
    new PrismaDeadlineImpactQuery(prisma),
    unitOfWork,
    clock,
  );

  const blindJudgingPolicy = new BlindJudgingPolicy(
    judgingPolicyRepository,
    membershipRepository,
    judgeAssignmentRepository,
  );

  // ─── Notifications, saved challenges and public challenge content (Gate 1) ──
  const notificationRepository = new PrismaNotificationRepository(prisma);
  const notificationAudience = new PrismaNotificationAudienceQuery(prisma);
  const notificationFanout = new NotificationFanout(
    notificationRepository,
    notificationAudience,
    unitOfWork,
    clock,
    idGenerator,
    logger,
  );
  const listMyNotifications = new ListMyNotificationsUseCase(
    notificationRepository,
    unitOfWork,
  );
  const countUnreadNotifications = new CountUnreadNotificationsUseCase(
    notificationRepository,
    unitOfWork,
  );
  const markNotificationRead = new MarkNotificationReadUseCase(
    notificationRepository,
    unitOfWork,
    clock,
  );
  const markAllNotificationsRead = new MarkAllNotificationsReadUseCase(
    notificationRepository,
    unitOfWork,
    clock,
  );

  const savedChallengeRepository = new PrismaSavedChallengeRepository(prisma);
  const listSavedChallenges = new ListSavedChallengesUseCase(
    savedChallengeRepository,
    unitOfWork,
  );
  const saveChallenge = new SaveChallengeUseCase(
    savedChallengeRepository,
    unitOfWork,
    clock,
    idGenerator,
  );
  const unsaveChallenge = new UnsaveChallengeUseCase(
    savedChallengeRepository,
    unitOfWork,
  );

  const challengePrizeRepository = new PrismaChallengePrizeRepository(prisma);
  const challengeFaqRepository = new PrismaChallengeFaqRepository(prisma);
  const listChallengePrizes = new ListChallengePrizesUseCase(
    challengePrizeRepository,
    unitOfWork,
  );
  const upsertChallengePrize = new UpsertChallengePrizeUseCase(
    challengePrizeRepository,
    membershipRepository,
    unitOfWork,
    clock,
    idGenerator,
  );
  const deleteChallengePrize = new DeleteChallengePrizeUseCase(
    challengePrizeRepository,
    membershipRepository,
    unitOfWork,
  );
  const listChallengeFaqs = new ListChallengeFaqsUseCase(
    challengeFaqRepository,
    unitOfWork,
  );
  const upsertChallengeFaq = new UpsertChallengeFaqUseCase(
    challengeFaqRepository,
    membershipRepository,
    unitOfWork,
    clock,
    idGenerator,
  );
  const deleteChallengeFaq = new DeleteChallengeFaqUseCase(
    challengeFaqRepository,
    membershipRepository,
    unitOfWork,
  );
  const imageStorage = new CloudinaryImageStorage({
    cloudName: config.CLOUDINARY_CLOUD_NAME,
    apiKey: config.CLOUDINARY_API_KEY,
    apiSecret: config.CLOUDINARY_API_SECRET,
  });
  const createTeam = new CreateTeamUseCase(
    teamRepository,
    challengeRepository,
    participationRepository,
    quotaEnforcer,
    unitOfWork,
    clock,
    idGenerator,
  );
  const registerForChallenge = new RegisterForChallengeUseCase(
    challengeRepository, challengeRoundRepository, participationRepository, registrationDefinitionRepository, eventPublisher, unitOfWork, clock, idGenerator,
  );
  const configureRegistration = new ConfigureRegistrationUseCase(
    challengeRepository,
    membershipRepository,
    registrationDefinitionRepository,
    auditLogWriter,
    outboxWriter,
    unitOfWork,
    clock,
    idGenerator,
  );
  const getRegistrationConfiguration =
    new GetRegistrationConfigurationUseCase(
      registrationDefinitionRepository,
      unitOfWork,
    );
  const getChallengePublishReadiness =
    new GetChallengePublishReadinessUseCase(
      challengeRepository,
      challengeRoundRepository,
      registrationDefinitionRepository,
      membershipRepository,
      unitOfWork,
    );
  const manageChallengeRound = new ManageChallengeRoundUseCase(
    challengeRepository,
    challengeRoundRepository,
    membershipRepository,
    auditLogWriter,
    outboxWriter,
    unitOfWork,
    clock,
    idGenerator,
  );
  const withdrawRegistration = new WithdrawRegistrationUseCase(
    participationRepository, eventPublisher, unitOfWork, clock,
  );
  const decideRegistration = new DecideRegistrationUseCase(
    participationRepository, membershipRepository, eventPublisher, unitOfWork, clock, idGenerator,
  );
  const leaveTeam = new LeaveTeamUseCase(teamRepository, unitOfWork, clock);
  const transferTeamLead = new TransferTeamLeadUseCase(teamRepository, membershipRepository, unitOfWork, clock);
  const createTeamInvitation = new CreateTeamInvitationUseCase(
    teamRepository,
    membershipRepository,
    emailDeliverySecretStore,
    outboxWriter,
    auditLogWriter,
    unitOfWork,
    clock,
    idGenerator,
    config.APP_URL,
  );
  const respondToTeamInvitation = new RespondToTeamInvitationUseCase(
    teamRepository,
    participationRepository,
    outboxWriter,
    auditLogWriter,
    unitOfWork,
    clock,
    idGenerator,
  );
  const revokeTeamInvitation = new RevokeTeamInvitationUseCase(
    teamRepository,
    membershipRepository,
    auditLogWriter,
    unitOfWork,
    clock,
    idGenerator,
  );
  const requestToJoinTeam = new RequestToJoinTeamUseCase(
    teamRepository,
    participationRepository,
    outboxWriter,
    auditLogWriter,
    unitOfWork,
    clock,
    idGenerator,
  );
  const decideTeamJoinRequest = new DecideTeamJoinRequestUseCase(
    teamRepository,
    membershipRepository,
    outboxWriter,
    auditLogWriter,
    unitOfWork,
    clock,
    idGenerator,
  );
  const withdrawTeamJoinRequest = new WithdrawTeamJoinRequestUseCase(
    teamRepository,
    outboxWriter,
    auditLogWriter,
    unitOfWork,
    clock,
    idGenerator,
  );
  const createSubmission = new CreateSubmissionUseCase(submissionRepository, teamRepository, challengeRepository, unitOfWork, clock, idGenerator);
  const finalizeSubmission = new FinalizeSubmissionUseCase(
    submissionRepository,
    teamRepository,
    challengeRepository,
    participationRepository,
    membershipRepository,
    eventPublisher,
    unitOfWork,
    clock,
    idGenerator,
  );
  const getSubmissionReceipt = new GetSubmissionReceiptUseCase(
    submissionRepository,
    teamRepository,
    membershipRepository,
    unitOfWork,
  );
  const getTeamSubmission = new GetTeamSubmissionUseCase(
    submissionRepository,
    teamRepository,
    membershipRepository,
    unitOfWork,
  );
  const reopenSubmission = new ReopenSubmissionUseCase(
    submissionRepository,
    membershipRepository,
    auditLogWriter,
    eventPublisher,
    unitOfWork,
    clock,
    idGenerator,
  );
  const createMediaUploadIntent = new CreateMediaUploadIntentUseCase(
    mediaUploadIntentStore,
    submissionRepository,
    teamRepository,
    imageStorage,
    quotaEnforcer,
    unitOfWork,
    clock,
    idGenerator,
    config.MAX_IMAGE_BYTES,
  );
  const completeMediaUpload = new CompleteMediaUploadUseCase(
    mediaUploadIntentStore,
    submissionRepository,
    teamRepository,
    imageStorage,
    eventPublisher,
    unitOfWork,
    clock,
    idGenerator,
  );
  const submitScore = new SubmitScoreUseCase(scoreRepository, scorecardRepository, rubricRepository, judgeAssignmentRepository, submissionRepository, eventPublisher, unitOfWork, clock, idGenerator);
  const submitScorecard = new SubmitScorecardUseCase(scorecardRepository, rubricRepository, judgeAssignmentRepository, submissionRepository, eventPublisher, unitOfWork, clock, idGenerator);
  const declareJudgeConflict = new DeclareJudgeConflictUseCase(
    judgeAssignmentRepository,
    auditLogWriter,
    eventPublisher,
    unitOfWork,
    clock,
    idGenerator,
  );
  const confirmJudgeNoConflict = new ConfirmJudgeNoConflictUseCase(
    judgeAssignmentRepository,
    auditLogWriter,
    eventPublisher,
    unitOfWork,
    clock,
    idGenerator,
  );
  const activateRubric = new ActivateRubricUseCase(rubricRepository, scorecardRepository, membershipRepository, auditLogWriter, eventPublisher, unitOfWork, clock, idGenerator);
  const reopenScorecard = new ReopenScorecardUseCase(scorecardRepository, membershipRepository, auditLogWriter, eventPublisher, unitOfWork, clock, idGenerator);
  const removeSubmissionMedia = new RemoveSubmissionMediaUseCase(submissionRepository, teamRepository, membershipRepository, outboxWriter, unitOfWork, clock);
  const recomputeLeaderboard = new RecomputeLeaderboardUseCase(scorecardRepository, rubricRepository, leaderboardReadModel, unitOfWork, clock, idGenerator);
  const createAnnouncement = new CreateAnnouncementUseCase(
    announcementRepository,
    membershipRepository,
    quotaEnforcer,
    eventPublisher,
    unitOfWork,
    clock,
    idGenerator,
  );
  const submitTicket = new SubmitTicketUseCase(supportTicketRepository, unitOfWork, clock, idGenerator);
  const getOrgDashboard = new GetOrgDashboardUseCase(membershipRepository, analyticsReadModel, unitOfWork);

  const matchmakingRepository = new PrismaMatchmakingRepository(prisma);
  const defineRubric = new DefineRubricUseCase(rubricRepository, membershipRepository, challengeRepository, challengeRoundRepository, auditLogWriter, unitOfWork, clock, idGenerator);
  const assignJudge = new AssignJudgeUseCase(judgeAssignmentRepository, membershipRepository, challengeRepository, unitOfWork, idGenerator, outboxWriter);
  const publishResults = new PublishResultsUseCase(
    rubricRepository,
    scorecardRepository,
    judgeAssignmentRepository,
    resultSnapshotRepository,
    membershipRepository,
    challengeRepository,
    auditLogWriter,
    eventPublisher,
    unitOfWork,
    clock,
    idGenerator,
  );
  const postMatchmakingListing = new PostMatchmakingListingUseCase(
    matchmakingRepository,
    teamRepository,
    membershipRepository,
    participationRepository,
    challengeRepository,
    unitOfWork,
    clock,
    idGenerator,
  );
  const withdrawMatchmakingListing = new WithdrawMatchmakingListingUseCase(matchmakingRepository, membershipRepository, unitOfWork, clock);
  const updateTicketStatus = new UpdateTicketStatusUseCase(
    supportTicketRepository,
    userRepository,
    unitOfWork,
    clock,
  );

  const challengeTrackRepository = new PrismaChallengeTrackRepository(prisma);
  const createChallengeTrack = new CreateChallengeTrackUseCase(challengeTrackRepository, challengeRepository, membershipRepository, unitOfWork, clock, idGenerator);
  const updateChallengeTrack = new UpdateChallengeTrackUseCase(challengeTrackRepository, challengeRepository, membershipRepository, unitOfWork, clock);
  const deleteChallengeTrack = new DeleteChallengeTrackUseCase(
    challengeTrackRepository,
    challengeRepository,
    membershipRepository,
    unitOfWork,
    clock,
  );
  const updateSubmission = new UpdateSubmissionUseCase(submissionRepository, teamRepository, challengeRepository, membershipRepository, auditLogWriter, unitOfWork, clock, idGenerator);
  const updateAnnouncement = new UpdateAnnouncementUseCase(announcementRepository, membershipRepository, unitOfWork, clock);
  const deleteAnnouncement = new DeleteAnnouncementUseCase(announcementRepository, membershipRepository, unitOfWork);
  const removeTeamMember = new RemoveTeamMemberUseCase(teamRepository, membershipRepository, unitOfWork, clock);
  const setTeamRosterLock = new SetTeamRosterLockUseCase(
    teamRepository,
    membershipRepository,
    auditLogWriter,
    eventPublisher,
    unitOfWork,
    clock,
    idGenerator,
  );
  const exportJobStatusStore = new RedisExportJobStatusStore(cacheRedis);
  const exportPostEventData = new ExportPostEventDataUseCase(
    membershipRepository,
    eventPublisher,
    exportJobStatusStore,
    unitOfWork,
    clock,
    idGenerator,
    config.EXPORT_STATUS_TTL_SECONDS,
  );

  return {
    config,
    logger,
    prisma,
    cacheRedis,
    sessionRedis,
    queueRedis,
    queueConnection,
    clock,
    idGenerator,
    unitOfWork,
    userRepository,
    orgRepository,
    membershipRepository,
    auditLogWriter,
    passwordHasher,
    sessionStore,
    cache,
    rateLimiter,
    quotaEnforcer,
    metrics,
    captchaVerifier,
    eventPublisher,
    outboxWriter,
    securityEventWriter,
    googleOAuth,
    githubOAuth,
    registerUser,
    login,
    logout,
    logoutAll,
    updateProfile,
    setLastUsedOrganization,
    verificationChallengeRepository,
    emailDeliverySecretStore,
    requestEmailVerificationCode,
    verifyEmailCode,
    requestPasswordResetCode,
    verifyPasswordResetCode,
    completePasswordResetWithGrant,
    completeOAuthLogin,
    passwordPolicy,
    recentAuthGuard,
    changePassword,
    requestEmailChange,
    confirmEmailChange,
    linkOAuthProvider,
    unlinkOAuthProvider,
    listMySessions,
    revokeMySession,
    adminRevokeUserSessions,
    emailDeliveryEventStore,
    captureEmailSender,
    retentionStore,
    retentionPolicy,
    requestAccountDeletion,
    cancelAccountDeletion,
    pseudonymizeUser,
    closeOrg,
    registerOrg,
    activateOrg,
    suspendOrg,
    rejectOrg,
    updateOrgProfile,
    changeMemberRole,
    removeMember,
    leaveOrg,
    invitationRepository,
    createInviteCode,
    redeemInviteCode,
    revokeInviteCode,
    sendDirectInvitation,
    acceptDirectInvitation,
    challengeRepository,
    createChallenge,
    updateChallenge,
    publishChallenge,
    pushChallengeDeadline,
    archiveChallenge,
    reconcileChallengeSchedule,
    teamRepository,
    submissionRepository,
    mediaUploadIntentStore,
    resultSnapshotRepository,
    realtimePubSub,
    realtimeRedis,
    rubricRepository,
    scoreRepository,
    scorecardRepository,
    leaderboardReadModel,
    judgeAssignmentRepository,
    announcementRepository,
    supportTicketRepository,
    analyticsReadModel,
    imageStorage,
    createTeam,
    leaveTeam,
    transferTeamLead,
    setTeamRosterLock,
    createTeamInvitation,
    respondToTeamInvitation,
    revokeTeamInvitation,
    requestToJoinTeam,
    decideTeamJoinRequest,
    withdrawTeamJoinRequest,
    createSubmission,
    finalizeSubmission,
    reopenSubmission,
    createMediaUploadIntent,
    completeMediaUpload,
    submitScore,
    submitScorecard,
    declareJudgeConflict,
    confirmJudgeNoConflict,
    activateRubric,
    reopenScorecard,
    removeSubmissionMedia,
    recomputeLeaderboard,
    createAnnouncement,
    submitTicket,
    getOrgDashboard,
    matchmakingRepository,
    defineRubric,
    assignJudge,
    publishResults,
    postMatchmakingListing,
    withdrawMatchmakingListing,
    updateTicketStatus,
    challengeTrackRepository,
    createChallengeTrack,
    updateChallengeTrack,
    deleteChallengeTrack,
    updateSubmission,
    updateAnnouncement,
    deleteAnnouncement,
    removeTeamMember,
    exportPostEventData,
    exportJobStatusStore,
    participationRepository,
    registrationDefinitionRepository,
    challengeRoundRepository,
    configureRegistration,
    getRegistrationConfiguration,
    getChallengePublishReadiness,
    manageChallengeRound,
    getScorecards,
    prepareResults,
    judgingPolicyRepository,
    defineJudgingPolicy,
    activateJudgingPolicy,
    getSubmissionReceipt,
    getTeamSubmission,
    getMyWork,
    previewDeadlineChange,
    blindJudgingPolicy,
    notificationRepository,
    notificationFanout,
    listMyNotifications,
    countUnreadNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    listSavedChallenges,
    saveChallenge,
    unsaveChallenge,
    listChallengePrizes,
    upsertChallengePrize,
    deleteChallengePrize,
    listChallengeFaqs,
    upsertChallengeFaq,
    deleteChallengeFaq,
    registerForChallenge,
    withdrawRegistration,
    decideRegistration,
    async dispose() {
      await realtimePubSub.dispose().catch(() => undefined);
      cacheRedis.disconnect();
      sessionRedis.disconnect();
      queueRedis.disconnect();
      realtimeRedis.disconnect();
      await disconnectPrisma();
    },
  };
}

function createRedisClient(url: string): Redis {
  const redis = new Redis(url, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    // Avoid infinite reconnect spam when infra is down (tests / local stop)
    retryStrategy(times) {
      if (times > 10) {
        return null;
      }
      return Math.min(times * 100, 2000);
    },
  });
  // Prevent unhandled 'error' events crashing the process during tests
  redis.on("error", () => {
    /* intentional: logged by callers / readiness checks */
  });
  return redis;
}
