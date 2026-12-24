package io.reelquest.game.handler;

import com.amazonaws.services.lambda.runtime.Context;
import com.amazonaws.services.lambda.runtime.RequestHandler;
import com.amazonaws.services.lambda.runtime.events.APIGatewayProxyRequestEvent;
import com.amazonaws.services.lambda.runtime.events.APIGatewayProxyResponseEvent;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.reelquest.domain.game.GameSessionValidator;
import io.reelquest.domain.game.GameSubmission;
import io.reelquest.domain.game.ValidationResult;
import io.reelquest.domain.graph.BidirectionalBfsFinder;
import io.reelquest.domain.graph.DynamoDbGraphDataProvider;
import io.reelquest.domain.graph.GraphDataProvider;
import io.reelquest.domain.graph.ShortestPathResult;
import io.reelquest.domain.idempotency.DynamoDbIdempotencyService;
import io.reelquest.domain.idempotency.IdempotencyRecord;
import io.reelquest.domain.idempotency.IdempotencyService;
import io.reelquest.domain.idempotency.IdempotencyStatus;
import io.reelquest.game.dto.CreateDuelRequest;
import io.reelquest.game.dto.DailyChallengeResponse;
import io.reelquest.game.dto.DuelResponse;
import io.reelquest.game.dto.HintResponse;
import io.reelquest.game.dto.LeaderboardEntry;
import io.reelquest.game.dto.SubmitDuelScoreRequest;
import io.reelquest.game.dto.UpdateDuelProgressRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminGetUserRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminSetUserPasswordRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.InvalidPasswordException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.ListUsersRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserNotFoundException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserType;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;
import software.amazon.awssdk.services.dynamodb.model.GetItemRequest;
import software.amazon.awssdk.services.dynamodb.model.Put;
import software.amazon.awssdk.services.dynamodb.model.PutItemRequest;
import software.amazon.awssdk.services.dynamodb.model.QueryRequest;
import software.amazon.awssdk.services.dynamodb.model.TransactWriteItem;
import software.amazon.awssdk.services.dynamodb.model.TransactWriteItemsRequest;
import software.amazon.awssdk.services.dynamodb.model.Update;
import software.amazon.awssdk.services.dynamodb.model.UpdateItemRequest;

import com.fasterxml.jackson.databind.JsonNode;
import io.reelquest.domain.model.Actor;
import io.reelquest.domain.model.Movie;
import io.reelquest.domain.model.MovieActorEdge;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

public class GameApiHandler implements RequestHandler<APIGatewayProxyRequestEvent, APIGatewayProxyResponseEvent> {

    private static final Logger log = LoggerFactory.getLogger(GameApiHandler.class);
    private static final String DEFAULT_TABLE = "reelquest-dev-data";

    private final ObjectMapper objectMapper;
    private final DynamoDbClient dynamoDbClient;
    private final String tableName;
    private final GraphDataProvider dataProvider;
    private final BidirectionalBfsFinder bfsFinder;
    private final GameSessionValidator validator;
    private final IdempotencyService idempotencyService;
    private final DailyChallengeService dailyService;
    private final CognitoIdentityProviderClient cognitoClient;
    private final String userPoolId;

    public GameApiHandler() {
        this.objectMapper = new ObjectMapper().configure(com.fasterxml.jackson.databind.DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
        String regionStr = System.getenv().getOrDefault("AWS_REGION", "eu-central-1");
        this.tableName = System.getenv().getOrDefault("DYNAMODB_TABLE", DEFAULT_TABLE);
        this.userPoolId = System.getenv().getOrDefault("COGNITO_USER_POOL_ID", "");
        Region awsRegion = Region.of(regionStr);
        this.dynamoDbClient = DynamoDbClient.builder().region(awsRegion).build();
        this.cognitoClient = CognitoIdentityProviderClient.builder().region(awsRegion).build();
        this.dataProvider = new DynamoDbGraphDataProvider(dynamoDbClient, tableName);
        this.bfsFinder = new BidirectionalBfsFinder(dataProvider);
        this.validator = new GameSessionValidator(dataProvider);
        this.idempotencyService = new DynamoDbIdempotencyService(dynamoDbClient, tableName);
        this.dailyService = new DailyChallengeService(dataProvider, bfsFinder);
    }

    public GameApiHandler(
            DynamoDbClient dynamoDbClient,
            String tableName,
            GraphDataProvider dataProvider,
            BidirectionalBfsFinder bfsFinder,
            GameSessionValidator validator,
            IdempotencyService idempotencyService,
            DailyChallengeService dailyService
    ) {
        this.objectMapper = new ObjectMapper().configure(com.fasterxml.jackson.databind.DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
        this.dynamoDbClient = dynamoDbClient;
        this.tableName = tableName;
        this.dataProvider = dataProvider;
        this.bfsFinder = bfsFinder;
        this.validator = validator;
        this.idempotencyService = idempotencyService;
        this.dailyService = dailyService;
        this.cognitoClient = null;
        this.userPoolId = "";
    }

    @Override
    public APIGatewayProxyResponseEvent handleRequest(APIGatewayProxyRequestEvent request, Context context) {
        String httpMethod = request.getHttpMethod();
        String path = request.getPath() != null ? request.getPath() : "";

        if ("OPTIONS".equalsIgnoreCase(httpMethod)) {
            return response(200, Map.of("status", "OK"));
        }

        try {
            if ("GET".equalsIgnoreCase(httpMethod) && path.endsWith("/admin/daily")) {
                return handleGetAdminDailyChallenge(request);
            }

            if ("POST".equalsIgnoreCase(httpMethod) && path.endsWith("/admin/users/reset-password")) {
                return handleAdminResetUserPassword(request);
            }

            if ("GET".equalsIgnoreCase(httpMethod) && path.endsWith("/daily")) {
                Map<String, String> queryParams = request.getQueryStringParameters();
                String dateStr = queryParams != null ? queryParams.get("date") : null;
                LocalDate targetDate = LocalDate.now();
                if (dateStr != null && !dateStr.isBlank()) {
                    try {
                        LocalDate parsedDate = LocalDate.parse(dateStr);
                        if (!parsedDate.isAfter(LocalDate.now())) {
                            targetDate = parsedDate;
                        }
                    } catch (Exception ignored) {}
                }
                DailyChallengeResponse challenge = dailyService.getDailyChallenge(targetDate);
                return response(200, challenge);
            }

            if ("GET".equalsIgnoreCase(httpMethod) && path.endsWith("/shortest-path")) {
                Map<String, String> queryParams = request.getQueryStringParameters();
                String start = queryParams != null ? queryParams.get("start") : null;
                String target = queryParams != null ? queryParams.get("target") : null;

                if (start == null || target == null) {
                    return response(400, Map.of("error", "Both 'start' and 'target' query parameters are required."));
                }

                ShortestPathResult result = bfsFinder.findShortestPath(start, target);
                return response(200, result);
            }

            if ("GET".equalsIgnoreCase(httpMethod) && (path.endsWith("/games/hint") || path.endsWith("/hint"))) {
                return handleGetHint(request);
            }

            if ("GET".equalsIgnoreCase(httpMethod) && path.endsWith("/leaderboard")) {
                Map<String, String> queryParams = request.getQueryStringParameters();
                String date = queryParams != null && queryParams.containsKey("date")
                        ? queryParams.get("date")
                        : (queryParams != null && queryParams.containsKey("scope")
                                ? queryParams.get("scope")
                                : LocalDate.now().toString());
                String scope = queryParams != null ? queryParams.get("scope") : null;
                String mode = queryParams != null ? queryParams.get("mode") : null;
                return handleGetLeaderboard(date, scope, mode);
            }

            if ("GET".equalsIgnoreCase(httpMethod) && path.matches(".*/actors/[^/]+/movies/?$")) {
                String actorId = path.replaceAll(".*/actors/([^/]+)/movies/?$", "$1");
                return handleGetActorMovies(actorId);
            }

            if ("GET".equalsIgnoreCase(httpMethod) && path.matches(".*/movies/[^/]+/cast/?$")) {
                String movieId = path.replaceAll(".*/movies/([^/]+)/cast/?$", "$1");
                return handleGetMovieCast(movieId);
            }

            if ("POST".equalsIgnoreCase(httpMethod) && path.endsWith("/games/submit")) {
                return handleSubmitGame(request);
            }

            if ("POST".equalsIgnoreCase(httpMethod) && (path.endsWith("/duels") || path.endsWith("/duels/create"))) {
                return handleCreateDuel(request);
            }

            if ("GET".equalsIgnoreCase(httpMethod) && path.matches(".*/duels/[^/]+/?$")) {
                String duelId = path.replaceAll(".*/duels/([^/]+)/?$", "$1").trim().toLowerCase();
                return handleGetDuel(duelId);
            }

            if ("POST".equalsIgnoreCase(httpMethod) && path.matches(".*/duels/[^/]+/join/?$")) {
                String duelId = path.replaceAll(".*/duels/([^/]+)/join/?$", "$1").trim().toLowerCase();
                return handleJoinDuel(duelId, request);
            }

            if ("POST".equalsIgnoreCase(httpMethod) && path.matches(".*/duels/[^/]+/progress/?$")) {
                String duelId = path.replaceAll(".*/duels/([^/]+)/progress/?$", "$1").trim().toLowerCase();
                return handleUpdateDuelProgress(duelId, request);
            }

            if ("POST".equalsIgnoreCase(httpMethod) && path.matches(".*/duels/[^/]+/submit/?$")) {
                String duelId = path.replaceAll(".*/duels/([^/]+)/submit/?$", "$1").trim().toLowerCase();
                return handleSubmitDuel(duelId, request);
            }

            if ("POST".equalsIgnoreCase(httpMethod) && path.matches(".*/duels/[^/]+/rematch/?$")) {
                String duelId = path.replaceAll(".*/duels/([^/]+)/rematch/?$", "$1").trim().toLowerCase();
                return handleRematchDuel(duelId, request);
            }

            if ("GET".equalsIgnoreCase(httpMethod) && (path.endsWith("/admin/users") || path.endsWith("/users"))) {
                return handleGetAdminUsers();
            }

            if ("GET".equalsIgnoreCase(httpMethod) && (path.endsWith("/admin/games/history") || path.endsWith("/games/history"))) {
                return handleGetAdminGamesHistory(request);
            }

            if ("POST".equalsIgnoreCase(httpMethod) && path.endsWith("/users/sync")) {
                return handleSyncUserProfile(request);
            }

            if ("GET".equalsIgnoreCase(httpMethod) && path.matches(".*/users/[^/]+/history/?$")) {
                String userId = path.replaceAll(".*/users/([^/]+)/history/?$", "$1");
                return handleGetUserHistory(userId);
            }

            if ("GET".equalsIgnoreCase(httpMethod) && path.matches(".*/users/[^/]+/?$")) {
                String userId = path.replaceAll(".*/users/([^/]+)/?$", "$1");
                return handleGetUserProfile(userId);
            }

            return response(404, Map.of("error", "Resource not found", "path", path));
        } catch (Exception e) {
            log.error("Unhandled exception processing request: {}", e.getMessage(), e);
            return response(500, Map.of("error", "Internal server error: " + e.getMessage()));
        }
    }

    private boolean isUserPro(AuthenticatedUser authUser) {
        if (authUser == null || dynamoDbClient == null) return false;
        try {
            var res = dynamoDbClient.getItem(GetItemRequest.builder()
                    .tableName(tableName)
                    .key(Map.of(
                            "PK", AttributeValue.fromS("USER#" + authUser.userId()),
                            "SK", AttributeValue.fromS("PROFILE")
                    ))
                    .build());
            if (res.hasItem() && res.item() != null) {
                Map<String, AttributeValue> item = res.item();
                return item.containsKey("tier") && "PRO".equalsIgnoreCase(item.get("tier").s());
            }
        } catch (Exception e) {
            log.warn("Error checking pro status for user {}: {}", authUser.userId(), e.getMessage());
        }
        return false;
    }

    private boolean isAdminRequest(APIGatewayProxyRequestEvent request) {
        if (request == null) return false;

        if (request.getRequestContext() != null && request.getRequestContext().getAuthorizer() != null) {
            Map<String, Object> authorizer = request.getRequestContext().getAuthorizer();
            Map<String, Object> claims = null;
            if (authorizer.get("jwt") instanceof Map<?, ?> jwtMap && jwtMap.get("claims") instanceof Map<?, ?> cMap) {
                claims = (Map<String, Object>) cMap;
            } else if (authorizer.get("claims") instanceof Map<?, ?> cMap) {
                claims = (Map<String, Object>) cMap;
            }
            if (claims != null) {
                Object groupsObj = claims.get("cognito:groups");
                if (groupsObj != null && String.valueOf(groupsObj).toLowerCase().contains("admins")) {
                    return true;
                }
                Object emailObj = claims.get("email");
                if (emailObj != null) {
                    String emailLower = String.valueOf(emailObj).toLowerCase();
                    if ("levani28100@gmail.com".equals(emailLower) || emailLower.contains("admin")) {
                        return true;
                    }
                }
            }
        }

        String authHeader = getHeader(request, "Authorization");
        if (authHeader != null && authHeader.regionMatches(true, 0, "Bearer ", 0, 7)) {
            String token = authHeader.substring(7).trim();
            try {
                String[] parts = token.split("\\.");
                if (parts.length >= 2) {
                    byte[] decoded = Base64.getUrlDecoder().decode(parts[1]);
                    JsonNode node = objectMapper.readTree(decoded);
                    if (node.has("cognito:groups")) {
                        JsonNode gNode = node.get("cognito:groups");
                        if (gNode.isArray()) {
                            for (JsonNode g : gNode) {
                                if ("Admins".equalsIgnoreCase(g.asText(""))) return true;
                            }
                        } else if (gNode.asText("").toLowerCase().contains("admins")) {
                            return true;
                        }
                    }
                    if (node.has("email")) {
                        String emailLower = node.get("email").asText("").toLowerCase();
                        if ("levani28100@gmail.com".equals(emailLower) || emailLower.contains("admin")) {
                            return true;
                        }
                    }
                }
            } catch (Exception e) {
                log.warn("Failed to parse admin Bearer token: {}", e.getMessage());
            }
        }

        return false;
    }

    private APIGatewayProxyResponseEvent handleGetAdminDailyChallenge(APIGatewayProxyRequestEvent request) {
        if (!isAdminRequest(request)) {
            return response(403, Map.of("error", "Forbidden: Administrator authorization required."));
        }
        Map<String, String> queryParams = request.getQueryStringParameters();
        String dateStr = queryParams != null ? queryParams.get("date") : null;
        LocalDate targetDate = LocalDate.now(ZoneOffset.UTC);
        if (dateStr != null && !dateStr.isBlank()) {
            try {
                targetDate = LocalDate.parse(dateStr.trim());
            } catch (Exception e) {
                return response(400, Map.of("error", "Invalid date format. Expected YYYY-MM-DD."));
            }
        }

        DailyChallengeResponse challenge = dailyService.getDailyChallenge(targetDate);
        ShortestPathResult optimalPath = null;
        if (challenge.startActor() != null && challenge.targetActor() != null) {
            try {
                optimalPath = bfsFinder.findShortestPath(challenge.startActor().id(), challenge.targetActor().id());
            } catch (Exception ignored) {}
        }

        Map<String, Object> payload = new HashMap<>();
        payload.put("date", challenge.date());
        payload.put("startActor", challenge.startActor());
        payload.put("targetActor", challenge.targetActor());
        payload.put("optimalDegrees", challenge.optimalDegrees());
        payload.put("optimalPath", optimalPath != null && optimalPath.path() != null ? optimalPath.path() : List.of());
        return response(200, payload);
    }

    private String sanitizeCognitoFilterValue(String val) {
        if (val == null) return "";
        return val.replace("\\", "").replace("\"", "").trim();
    }

    private String findCognitoUsernameByFilter(String filterExpr) {
        try {
            var res = cognitoClient.listUsers(ListUsersRequest.builder()
                    .userPoolId(userPoolId)
                    .filter(filterExpr)
                    .limit(1)
                    .build());
            if (res.hasUsers() && !res.users().isEmpty()) {
                UserType found = res.users().get(0);
                if (found.username() != null && !found.username().isBlank()) {
                    return found.username();
                }
            }
        } catch (Exception ignored) {}
        return null;
    }

    private String resolveCognitoUsername(String userId, String email, String username) {
        String effectiveEmail = email != null ? email.trim() : "";
        if ((effectiveEmail.isBlank() || effectiveEmail.endsWith("@reelquest.user")) && userId != null && !userId.isBlank() && dynamoDbClient != null) {
            try {
                var prof = dynamoDbClient.getItem(GetItemRequest.builder()
                        .tableName(tableName)
                        .key(Map.of(
                                "PK", AttributeValue.fromS("USER#" + userId.trim()),
                                "SK", AttributeValue.fromS("PROFILE")
                        ))
                        .build());
                if (prof.hasItem() && prof.item() != null && prof.item().containsKey("email")) {
                    String dbEmail = prof.item().get("email").s();
                    if (dbEmail != null && !dbEmail.isBlank() && !dbEmail.endsWith("@reelquest.user")) {
                        effectiveEmail = dbEmail.trim();
                    }
                }
            } catch (Exception ignored) {}
        }

        if (userId != null && !userId.isBlank()) {
            String bySub = findCognitoUsernameByFilter("sub = \"" + sanitizeCognitoFilterValue(userId) + "\"");
            if (bySub != null) return bySub;
        }

        if (!effectiveEmail.isBlank() && effectiveEmail.contains("@") && !effectiveEmail.endsWith("@reelquest.user")) {
            String byEmail = findCognitoUsernameByFilter("email = \"" + sanitizeCognitoFilterValue(effectiveEmail) + "\"");
            if (byEmail != null) return byEmail;
        }

        if (username != null && !username.isBlank()) {
            String cleanUname = sanitizeCognitoFilterValue(username);
            String byUname = findCognitoUsernameByFilter("username = \"" + cleanUname + "\"");
            if (byUname != null) return byUname;
            String byPref = findCognitoUsernameByFilter("preferred_username = \"" + cleanUname + "\"");
            if (byPref != null) return byPref;
        }

        List<String> directCandidates = new ArrayList<>();
        if (!effectiveEmail.isBlank() && !effectiveEmail.endsWith("@reelquest.user")) {
            directCandidates.add(effectiveEmail);
        }
        if (userId != null && !userId.isBlank()) {
            directCandidates.add(userId.trim());
        }
        if (username != null && !username.isBlank()) {
            directCandidates.add(username.trim());
        }

        for (String candidate : directCandidates) {
            try {
                var getRes = cognitoClient.adminGetUser(AdminGetUserRequest.builder()
                        .userPoolId(userPoolId)
                        .username(candidate)
                        .build());
                if (getRes.username() != null && !getRes.username().isBlank()) {
                    return getRes.username();
                }
            } catch (Exception ignored) {}
        }

        return null;
    }

    private APIGatewayProxyResponseEvent handleAdminResetUserPassword(APIGatewayProxyRequestEvent request) {
        if (!isAdminRequest(request)) {
            return response(403, Map.of("error", "Forbidden: Administrator authorization required."));
        }
        if (cognitoClient == null || userPoolId == null || userPoolId.isBlank()) {
            return response(500, Map.of("error", "Cognito User Pool is not configured on this environment."));
        }
        if (request.getBody() == null || request.getBody().isBlank()) {
            return response(400, Map.of("error", "Request body is required."));
        }

        try {
            JsonNode root = objectMapper.readTree(request.getBody());
            String userId = root.path("userId").asText("");
            String email = root.path("email").asText("");
            String username = root.path("username").asText("");
            String newPassword = root.path("newPassword").asText("");

            if (newPassword.length() < 8) {
                return response(400, Map.of("error", "Password must be at least 8 characters long."));
            }

            String cognitoUsername = resolveCognitoUsername(userId, email, username);
            if (cognitoUsername == null || cognitoUsername.isBlank()) {
                return response(404, Map.of("error", "Target user could not be found in Cognito User Pool."));
            }

            cognitoClient.adminSetUserPassword(AdminSetUserPasswordRequest.builder()
                    .userPoolId(userPoolId)
                    .username(cognitoUsername)
                    .password(newPassword)
                    .permanent(true)
                    .build());

            return response(200, Map.of(
                    "success", true,
                    "username", cognitoUsername,
                    "message", "Password has been permanently updated."
            ));
        } catch (InvalidPasswordException e) {
            return response(400, Map.of("error", e.awsErrorDetails() != null ? e.awsErrorDetails().errorMessage() : e.getMessage()));
        } catch (UserNotFoundException e) {
            return response(404, Map.of("error", "User not found in Cognito User Pool."));
        } catch (Exception e) {
            log.error("Failed to reset password via Cognito: {}", e.getMessage(), e);
            return response(500, Map.of("error", "Failed to reset password: " + e.getMessage()));
        }
    }

    private APIGatewayProxyResponseEvent handleGetHint(APIGatewayProxyRequestEvent request) {
        Map<String, String> queryParams = request.getQueryStringParameters();
        String current = queryParams != null ? queryParams.get("current") : null;
        String target = queryParams != null ? queryParams.get("target") : null;

        if (current == null || target == null || current.isBlank() || target.isBlank()) {
            return response(400, Map.of("error", "Both 'current' and 'target' query parameters are required."));
        }

        AuthenticatedUser authUser = extractAuthenticatedUser(request);
        boolean isPro = isUserPro(authUser);

        Actor currentActor = dataProvider.findActorById(current)
                .orElse(new Actor(current, "Current Actor", 0.0, null));
        Actor targetActor = dataProvider.findActorById(target)
                .orElse(new Actor(target, "Target Actor", 0.0, null));

        if (current.equals(target)) {
            return response(200, new HintResponse(
                    current,
                    currentActor.name(),
                    target,
                    targetActor.name(),
                    0,
                    "You have already reached the target actor!",
                    null,
                    null,
                    0,
                    null,
                    target,
                    targetActor.name(),
                    targetActor.profilePath(),
                    isPro,
                    isPro ? -1 : 1
            ));
        }

        ShortestPathResult result = bfsFinder.findShortestPath(current, target);
        if (result == null || !result.found() || result.path().isEmpty()) {
            return response(404, Map.of("error", "No connection path found from current actor to target."));
        }

        io.reelquest.domain.graph.PathConnection step = result.path().get(0);
        Movie movie = dataProvider.findMovieById(step.movieId()).orElse(null);
        Actor nextActor = dataProvider.findActorById(step.toActorId())
                .orElse(new Actor(step.toActorId(), step.toActorName(), 0.0, null));

        int year = movie != null ? movie.year() : 0;
        String poster = movie != null ? movie.posterPath() : null;
        String director = movie != null ? movie.director() : null;
        List<String> genres = movie != null ? movie.genres() : List.of();
        String genreStr = (genres != null && !genres.isEmpty()) ? genres.get(0).toLowerCase() : null;

        String riddleClue;
        if (director != null && !director.isBlank()) {
            riddleClue = "Look into a " + (year > 0 ? year + " " : "") + (genreStr != null ? genreStr + " " : "")
                    + "film directed by " + director + ", where " + step.fromActorName() + " and " + step.toActorName() + " shared the screen!";
        } else if (genreStr != null && year > 0) {
            riddleClue = "In " + year + ", " + step.fromActorName() + " starred in an acclaimed " + genreStr
                    + " feature connecting directly toward " + step.toActorName() + ".";
        } else if (year > 0) {
            riddleClue = "Think back to the year " + year + " in cinema history. " + step.fromActorName()
                    + " starred in a key production alongside " + step.toActorName() + "!";
        } else {
            riddleClue = "Search through " + step.fromActorName() + "'s filmography for a title featuring "
                    + step.toActorName() + "!";
        }

        int freeHintsRemaining = isPro ? -1 : 1;

        HintResponse hint = new HintResponse(
                current,
                step.fromActorName(),
                target,
                targetActor.name(),
                result.degrees(),
                riddleClue,
                step.movieId(),
                step.movieTitle(),
                year,
                poster,
                step.toActorId(),
                step.toActorName(),
                nextActor.profilePath(),
                isPro,
                freeHintsRemaining
        );

        return response(200, hint);
    }

    private Map<String, Object> mapSessionItem(Map<String, AttributeValue> item) {
        Map<String, Object> map = new HashMap<>();
        String sk = item.containsKey("SK") ? item.get("SK").s() : "";
        map.put("sessionId", sk);
        map.put("date", sk.replaceAll("SESSION#([^#]+)#.*", "$1"));
        map.put("userId", item.containsKey("userId") ? item.get("userId").s() : "");
        map.put("username", item.containsKey("username") ? item.get("username").s() : "Cinephile");
        map.put("gameMode", item.containsKey("gameMode") ? item.get("gameMode").s() : "six-degrees");
        map.put("subMode", item.containsKey("subMode") ? item.get("subMode").s() : "daily");
        long mappedScore = item.containsKey("score") ? Long.parseLong(item.get("score").n()) : 0L;
        int mappedMoves = item.containsKey("moves") ? Integer.parseInt(item.get("moves").n()) : 0;
        boolean mappedWon = item.containsKey("won") && item.get("won").bool() != null
                ? Boolean.TRUE.equals(item.get("won").bool())
                : (mappedScore > 0 || mappedMoves > 0);
        boolean mappedForfeited = item.containsKey("forfeited") && item.get("forfeited").bool() != null
                && Boolean.TRUE.equals(item.get("forfeited").bool());
        map.put("score", mappedScore);
        map.put("moves", mappedMoves);
        map.put("won", mappedWon);
        map.put("forfeited", mappedForfeited);
        map.put("durationSeconds", item.containsKey("durationSeconds") ? Long.parseLong(item.get("durationSeconds").n()) : 0L);
        map.put("startActorId", item.containsKey("startActorId") ? item.get("startActorId").s() : "");
        map.put("startActorName", item.containsKey("startActorName") ? item.get("startActorName").s() : "");
        map.put("targetActorId", item.containsKey("targetActorId") ? item.get("targetActorId").s() : "");
        map.put("targetActorName", item.containsKey("targetActorName") ? item.get("targetActorName").s() : "");
        if (item.containsKey("optimalHops")) {
            map.put("optimalHops", Integer.parseInt(item.get("optimalHops").n()));
        }
        if (item.containsKey("matchedOtara") && item.get("matchedOtara").bool() != null) {
            map.put("matchedOtara", item.get("matchedOtara").bool());
        }
        if (item.containsKey("usedHint") && item.get("usedHint").bool() != null) {
            map.put("usedHint", item.get("usedHint").bool());
        }
        if (item.containsKey("undos")) {
            map.put("undos", Integer.parseInt(item.get("undos").n()));
        }
        if (item.containsKey("targetMovieTitle")) {
            map.put("targetMovieTitle", item.get("targetMovieTitle").s());
        }
        if (item.containsKey("targetMovieYear")) {
            map.put("targetMovieYear", item.get("targetMovieYear").s());
        }
        if (item.containsKey("targetMovieDirector")) {
            map.put("targetMovieDirector", item.get("targetMovieDirector").s());
        }
        if (item.containsKey("targetMoviePosterPath")) {
            map.put("targetMoviePosterPath", item.get("targetMoviePosterPath").s());
        }
        if (item.containsKey("opponentUsername")) {
            map.put("opponentUsername", item.get("opponentUsername").s());
        }
        if (item.containsKey("opponentScore")) {
            map.put("opponentScore", Long.parseLong(item.get("opponentScore").n()));
        }
        if (item.containsKey("duelResult")) {
            map.put("duelResult", item.get("duelResult").s());
        }
        map.put("createdAt", item.containsKey("createdAt") ? item.get("createdAt").s() : "");
        return map;
    }

    private Map<String, Object> mapUserProfile(Map<String, AttributeValue> item, String fallbackUserId) {
        Map<String, Object> map = new HashMap<>();
        String userId = item.containsKey("userId") ? item.get("userId").s() :
                (item.containsKey("PK") ? item.get("PK").s().replace("USER#", "") : fallbackUserId);
        map.put("id", userId);
        map.put("userId", userId);
        map.put("email", item.containsKey("email") ? item.get("email").s() : userId + "@reelquest.user");
        map.put("username", item.containsKey("username") ? item.get("username").s() : "Cinephile");
        map.put("role", item.containsKey("role") ? item.get("role").s() : "PLAYER");
        String tier = item.containsKey("tier") ? item.get("tier").s() : "FREE";
        map.put("tier", tier);
        map.put("isPro", "PRO".equalsIgnoreCase(tier));
        map.put("status", item.containsKey("status") ? item.get("status").s() : "ACTIVE");
        LocalDate todayUtc = LocalDate.now(ZoneOffset.UTC);
        String todayStr = todayUtc.toString();
        String yesterdayStr = todayUtc.minusDays(1).toString();
        String lastCompletedDate = item.containsKey("lastCompletedDate") ? item.get("lastCompletedDate").s() : null;

        int rawStreak = item.containsKey("streak") ? Integer.parseInt(item.get("streak").n()) : 0;
        int activeStreak = rawStreak;
        if (lastCompletedDate == null || (!lastCompletedDate.equals(todayStr) && !lastCompletedDate.equals(yesterdayStr))) {
            activeStreak = 0;
        }

        map.put("streak", activeStreak);
        map.put("longestStreak", item.containsKey("longestStreak") ? Integer.parseInt(item.get("longestStreak").n()) : rawStreak);
        map.put("lastCompletedDate", lastCompletedDate != null ? lastCompletedDate : "");
        map.put("gamesPlayed", item.containsKey("gamesPlayed") ? Integer.parseInt(item.get("gamesPlayed").n()) : 0);
        map.put("gamesWon", item.containsKey("gamesWon") ? Integer.parseInt(item.get("gamesWon").n()) : 0);
        map.put("duelsWon", item.containsKey("duelsWon") ? Integer.parseInt(item.get("duelsWon").n()) : 0);
        map.put("totalScore", item.containsKey("totalScore") ? Long.parseLong(item.get("totalScore").n()) : 0L);
        String createdAt = item.containsKey("createdAt") ? item.get("createdAt").s() : "2026-10-25";
        map.put("joinedAt", createdAt.length() >= 10 ? createdAt.substring(0, 10) : createdAt);
        map.put("createdAt", createdAt);
        map.put("updatedAt", item.containsKey("updatedAt") ? item.get("updatedAt").s() : "");
        for (String field : List.of(
                "firstName", "lastName", "countryCode", "nationality", "countryFlag",
                "bio", "favoriteDirector", "favoriteMovie", "favoriteGenre", "avatarId", "customAvatarUrl"
        )) {
            if (item.containsKey(field) && item.get(field).s() != null) {
                map.put(field, item.get(field).s());
            }
        }
        return map;
    }

    private APIGatewayProxyResponseEvent handleGetUserHistory(String userId) {
        if (dynamoDbClient == null || userId == null || userId.isBlank()) {
            return response(200, List.of());
        }

        try {
            QueryRequest query = QueryRequest.builder()
                    .tableName(tableName)
                    .keyConditionExpression("PK = :pk and begins_with(SK, :skPrefix)")
                    .expressionAttributeValues(Map.of(
                            ":pk", AttributeValue.fromS("USER#" + userId),
                            ":skPrefix", AttributeValue.fromS("SESSION#")
                    ))
                    .scanIndexForward(false)
                    .limit(150)
                    .build();

            var res = dynamoDbClient.query(query);
            List<Map<String, Object>> sessions = res.items().stream()
                    .map(this::mapSessionItem)
                    .toList();

            return response(200, sessions);
        } catch (Exception e) {
            log.error("Failed to fetch user history for {}: {}", userId, e.getMessage(), e);
            return response(500, Map.of("error", "Failed to fetch user history: " + e.getMessage()));
        }
    }

    private APIGatewayProxyResponseEvent handleGetAdminUsers() {
        if (dynamoDbClient == null) {
            return response(200, List.of());
        }

        try {
            Set<String> userIds = new LinkedHashSet<>();

            try {
                var reg = dynamoDbClient.getItem(GetItemRequest.builder()
                        .tableName(tableName)
                        .key(Map.of("PK", AttributeValue.fromS("ADMIN#USERS"), "SK", AttributeValue.fromS("REGISTRY")))
                        .build());
                if (reg.hasItem() && reg.item().containsKey("userIds")) {
                    userIds.addAll(reg.item().get("userIds").ss());
                }
            } catch (Exception e) {
                log.warn("Failed reading ADMIN#USERS registry: {}", e.getMessage());
            }

            if (userIds.isEmpty()) {
                return response(200, List.of());
            }

            List<Map<String, Object>> users = new ArrayList<>();
            for (String uid : userIds) {
                try {
                    var res = dynamoDbClient.getItem(GetItemRequest.builder()
                            .tableName(tableName)
                            .key(Map.of("PK", AttributeValue.fromS("USER#" + uid), "SK", AttributeValue.fromS("PROFILE")))
                            .build());
                    if (res.hasItem() && res.item() != null) {
                        users.add(mapUserProfile(res.item(), uid));
                    }
                } catch (Exception e) {
                    log.warn("Failed fetching profile for {}: {}", uid, e.getMessage());
                }
            }

            users.sort((a, b) -> ((Long) b.getOrDefault("totalScore", 0L)).compareTo((Long) a.getOrDefault("totalScore", 0L)));
            return response(200, users);
        } catch (Exception e) {
            log.error("Failed to fetch admin users: {}", e.getMessage(), e);
            return response(500, Map.of("error", "Failed to fetch users: " + e.getMessage()));
        }
    }

    private APIGatewayProxyResponseEvent handleGetAdminGamesHistory(APIGatewayProxyRequestEvent request) {
        if (dynamoDbClient == null) {
            return response(200, List.of());
        }

        try {
            Map<String, String> qp = request.getQueryStringParameters();
            String filterUserId = qp != null ? qp.get("userId") : null;
            String filterGameMode = qp != null ? qp.get("gameMode") : null;

            Set<String> targetUserIds = new LinkedHashSet<>();
            if (filterUserId != null && !filterUserId.isBlank() && !"ALL".equalsIgnoreCase(filterUserId)) {
                targetUserIds.add(filterUserId);
            } else {
                try {
                    var reg = dynamoDbClient.getItem(GetItemRequest.builder()
                            .tableName(tableName)
                            .key(Map.of("PK", AttributeValue.fromS("ADMIN#USERS"), "SK", AttributeValue.fromS("REGISTRY")))
                            .build());
                    if (reg.hasItem() && reg.item().containsKey("userIds")) {
                        targetUserIds.addAll(reg.item().get("userIds").ss());
                    }
                } catch (Exception ignored) {}
            }

            if (targetUserIds.isEmpty()) {
                return response(200, List.of());
            }

            List<Map<String, Object>> allSessions = new ArrayList<>();
            for (String uid : targetUserIds) {
                try {
                    QueryRequest query = QueryRequest.builder()
                            .tableName(tableName)
                            .keyConditionExpression("PK = :pk and begins_with(SK, :skPrefix)")
                            .expressionAttributeValues(Map.of(
                                    ":pk", AttributeValue.fromS("USER#" + uid),
                                    ":skPrefix", AttributeValue.fromS("SESSION#")
                            ))
                            .scanIndexForward(false)
                            .limit(50)
                            .build();

                    var res = dynamoDbClient.query(query);
                    for (var item : res.items()) {
                        Map<String, Object> session = mapSessionItem(item);
                        if (filterGameMode == null || "ALL".equalsIgnoreCase(filterGameMode)
                                || filterGameMode.equalsIgnoreCase((String) session.get("gameMode"))) {
                            allSessions.add(session);
                        }
                    }
                } catch (Exception e) {
                    log.warn("Failed querying sessions for {}: {}", uid, e.getMessage());
                }
            }

            allSessions.sort((a, b) -> {
                String ca = (String) a.getOrDefault("createdAt", "");
                String cb = (String) b.getOrDefault("createdAt", "");
                return cb.compareTo(ca);
            });

            return response(200, allSessions);
        } catch (Exception e) {
            log.error("Failed to fetch admin game history: {}", e.getMessage(), e);
            return response(500, Map.of("error", "Failed to fetch match history: " + e.getMessage()));
        }
    }

    private APIGatewayProxyResponseEvent handleSyncUserProfile(APIGatewayProxyRequestEvent request) {
        if (dynamoDbClient == null) {
            return response(500, Map.of("error", "Database not configured"));
        }

        try {
            if (request.getBody() == null || request.getBody().isBlank()) {
                return response(400, Map.of("error", "Missing body"));
            }

            JsonNode json = objectMapper.readTree(request.getBody());
            String userId = json.has("userId") ? json.get("userId").asText() : null;
            if (userId == null || userId.isBlank()) {
                return response(400, Map.of("error", "Missing userId"));
            }
            String email = json.has("email") ? json.get("email").asText() : "";
            String username = json.has("username") ? json.get("username").asText() : (email.contains("@") ? email.split("@")[0] : "Cinephile");
            boolean isPro = json.has("isPro") && json.get("isPro").asBoolean();

            String now = Instant.now().toString();
            Map<String, AttributeValue> item = new HashMap<>();
            item.put("PK", AttributeValue.fromS("USER#" + userId));
            item.put("SK", AttributeValue.fromS("PROFILE"));
            item.put("Type", AttributeValue.fromS("USER_PROFILE"));
            item.put("userId", AttributeValue.fromS(userId));
            item.put("email", AttributeValue.fromS(email));
            item.put("username", AttributeValue.fromS(username));
            item.put("role", AttributeValue.fromS("PLAYER"));
            item.put("tier", AttributeValue.fromS(isPro ? "PRO" : "FREE"));
            item.put("status", AttributeValue.fromS("ACTIVE"));
            item.put("updatedAt", AttributeValue.fromS(now));

            List<String> optionalProfileFields = List.of(
                    "firstName", "lastName", "countryCode", "nationality", "countryFlag",
                    "bio", "favoriteDirector", "favoriteMovie", "favoriteGenre", "avatarId"
            );

            try {
                var existing = dynamoDbClient.getItem(GetItemRequest.builder()
                        .tableName(tableName)
                        .key(Map.of("PK", AttributeValue.fromS("USER#" + userId), "SK", AttributeValue.fromS("PROFILE")))
                        .build());
                Map<String, AttributeValue> ex = (existing.hasItem() && existing.item() != null && !existing.item().isEmpty())
                        ? existing.item()
                        : findLegacyProfileByEmailOrUsername(email, username);

                if (ex != null && !ex.isEmpty()) {
                    if (email.isBlank() && ex.containsKey("email")) {
                        email = ex.get("email").s();
                        item.put("email", ex.get("email"));
                    }
                    if (!json.has("username") && ex.containsKey("username")) {
                        item.put("username", ex.get("username"));
                    }
                    if (ex.containsKey("createdAt")) item.put("createdAt", ex.get("createdAt"));
                    if (ex.containsKey("streak")) item.put("streak", ex.get("streak"));
                    if (ex.containsKey("longestStreak")) item.put("longestStreak", ex.get("longestStreak"));
                    if (ex.containsKey("lastCompletedDate")) item.put("lastCompletedDate", ex.get("lastCompletedDate"));
                    if (ex.containsKey("gamesPlayed")) item.put("gamesPlayed", ex.get("gamesPlayed"));
                    if (ex.containsKey("gamesWon")) item.put("gamesWon", ex.get("gamesWon"));
                    if (ex.containsKey("duelsWon")) item.put("duelsWon", ex.get("duelsWon"));
                    if (ex.containsKey("totalScore")) item.put("totalScore", ex.get("totalScore"));
                    if (ex.containsKey("role")) item.put("role", ex.get("role"));
                    if (ex.containsKey("tier") && "PRO".equalsIgnoreCase(ex.get("tier").s())) {
                        isPro = true;
                        item.put("tier", AttributeValue.fromS("PRO"));
                    }
                    for (String field : optionalProfileFields) {
                        if (ex.containsKey(field)) {
                            item.put(field, ex.get(field));
                        }
                    }
                    if (ex.containsKey("customAvatarUrl")) {
                        item.put("customAvatarUrl", ex.get("customAvatarUrl"));
                    }
                } else {
                    item.put("createdAt", AttributeValue.fromS(now));
                    item.put("streak", AttributeValue.fromN("0"));
                    item.put("longestStreak", AttributeValue.fromN("0"));
                    item.put("gamesPlayed", AttributeValue.fromN("0"));
                    item.put("gamesWon", AttributeValue.fromN("0"));
                    item.put("duelsWon", AttributeValue.fromN("0"));
                    item.put("totalScore", AttributeValue.fromN("0"));
                }
            } catch (Exception ignored) {}

            for (String field : optionalProfileFields) {
                if (json.has(field)) {
                    if (json.get(field).isNull()) {
                        item.remove(field);
                    } else {
                        item.put(field, AttributeValue.fromS(json.get(field).asText("")));
                    }
                }
            }
            if (json.has("customAvatarUrl")) {
                if (json.get("customAvatarUrl").isNull() || json.get("customAvatarUrl").asText("").isBlank()) {
                    item.remove("customAvatarUrl");
                } else {
                    String avatarUrl = json.get("customAvatarUrl").asText("");
                    if (avatarUrl.length() < 300_000) {
                        item.put("customAvatarUrl", AttributeValue.fromS(avatarUrl));
                    }
                }
            }

            if (!email.isBlank()) {
                item.put("GSI1PK", AttributeValue.fromS("EMAIL#" + email));
                item.put("GSI1SK", AttributeValue.fromS("STATUS#" + (isPro ? "PRO" : "FREE")));
            }

            dynamoDbClient.putItem(PutItemRequest.builder().tableName(tableName).item(item).build());

            try {
                dynamoDbClient.updateItem(UpdateItemRequest.builder()
                        .tableName(tableName)
                        .key(Map.of("PK", AttributeValue.fromS("ADMIN#USERS"), "SK", AttributeValue.fromS("REGISTRY")))
                        .updateExpression("ADD userIds :uidSet")
                        .expressionAttributeValues(Map.of(":uidSet", AttributeValue.builder().ss(userId).build()))
                        .build());
            } catch (Exception ignored) {}

            return response(200, mapUserProfile(item, userId));
        } catch (Exception e) {
            log.error("Failed to sync profile: {}", e.getMessage(), e);
            return response(500, Map.of("error", "Failed to sync profile: " + e.getMessage()));
        }
    }

    private APIGatewayProxyResponseEvent handleGetUserProfile(String userId) {
        if (dynamoDbClient == null || userId == null || userId.isBlank()) {
            return response(400, Map.of("error", "Missing userId"));
        }

        try {
            var res = dynamoDbClient.getItem(GetItemRequest.builder()
                    .tableName(tableName)
                    .key(Map.of("PK", AttributeValue.fromS("USER#" + userId), "SK", AttributeValue.fromS("PROFILE")))
                    .build());
            if (!res.hasItem() || res.item() == null || res.item().isEmpty()) {
                var lbRes = dynamoDbClient.getItem(GetItemRequest.builder()
                        .tableName(tableName)
                        .key(Map.of("PK", AttributeValue.fromS("LEADERBOARD#ALL_TIME"), "SK", AttributeValue.fromS("USER#" + userId)))
                        .build());
                if (lbRes.hasItem() && lbRes.item() != null && !lbRes.item().isEmpty()) {
                    var lbItem = lbRes.item();
                    Map<String, Object> fallback = new HashMap<>();
                    fallback.put("id", userId);
                    fallback.put("userId", userId);
                    fallback.put("username", lbItem.containsKey("username") ? lbItem.get("username").s() : "Cinephile");
                    boolean isPro = lbItem.containsKey("isPro") && Boolean.TRUE.equals(lbItem.get("isPro").bool());
                    fallback.put("tier", isPro ? "PRO" : "FREE");
                    fallback.put("isPro", isPro);
                    fallback.put("totalScore", lbItem.containsKey("score") ? Long.parseLong(lbItem.get("score").n()) : 0L);
                    int wins = lbItem.containsKey("moves") ? Integer.parseInt(lbItem.get("moves").n()) : 0;
                    fallback.put("gamesWon", wins);
                    fallback.put("gamesPlayed", wins);
                    fallback.put("streak", 0);
                    fallback.put("longestStreak", 0);
                    fallback.put("duelsWon", 0);
                    return response(200, fallback);
                }
                return response(404, Map.of("error", "User profile not found"));
            }
            return response(200, mapUserProfile(res.item(), userId));
        } catch (Exception e) {
            log.error("Failed to get user profile for {}: {}", userId, e.getMessage(), e);
            return response(500, Map.of("error", "Failed to get profile: " + e.getMessage()));
        }
    }

    private APIGatewayProxyResponseEvent handleGetActorMovies(String actorId) {
        List<MovieActorEdge> edges = dataProvider.findMoviesByActor(actorId);
        List<Movie> movies = edges.parallelStream()
                .map(e -> dataProvider.findMovieById(e.movieId()))
                .flatMap(Optional::stream)
                .sorted(Comparator.comparingInt(Movie::voteCount).reversed())
                .toList();
        return response(200, movies);
    }

    private APIGatewayProxyResponseEvent handleGetMovieCast(String movieId) {
        List<MovieActorEdge> edges = dataProvider.findActorsByMovie(movieId);
        List<Map<String, Object>> cast = edges.parallelStream()
                .map(e -> {
                    Optional<Actor> actor = dataProvider.findActorById(e.actorId());
                    if (actor.isEmpty()) return null;
                    Map<String, Object> map = new HashMap<>();
                    map.put("id", actor.get().id());
                    map.put("name", actor.get().name());
                    map.put("popularity", actor.get().popularity());
                    map.put("profilePath", actor.get().profilePath());
                    map.put("character", e.character());
                    map.put("billingOrder", e.billingOrder());
                    return map;
                })
                .filter(Objects::nonNull)
                .sorted(Comparator.comparingInt(m -> (int) m.get("billingOrder")))
                .toList();
        return response(200, cast);
    }

    private Map<String, AttributeValue> findLegacyProfileByEmailOrUsername(String email, String username) {
        if (dynamoDbClient == null) return null;
        try {
            var reg = dynamoDbClient.getItem(GetItemRequest.builder()
                    .tableName(tableName)
                    .key(Map.of("PK", AttributeValue.fromS("ADMIN#USERS"), "SK", AttributeValue.fromS("REGISTRY")))
                    .build());
            if (!reg.hasItem() || !reg.item().containsKey("userIds")) return null;
            for (String uid : reg.item().get("userIds").ss()) {
                var res = dynamoDbClient.getItem(GetItemRequest.builder()
                        .tableName(tableName)
                        .key(Map.of("PK", AttributeValue.fromS("USER#" + uid), "SK", AttributeValue.fromS("PROFILE")))
                        .build());
                if (res.hasItem() && res.item() != null) {
                    var item = res.item();
                    String exEmail = item.containsKey("email") ? item.get("email").s() : "";
                    String exName = item.containsKey("username") ? item.get("username").s() : "";
                    if ((!email.isBlank() && email.equalsIgnoreCase(exEmail))
                            || (!username.isBlank() && username.equalsIgnoreCase(exName))) {
                        return item;
                    }
                }
            }
        } catch (Exception ignored) {}
        return null;
    }

    private APIGatewayProxyResponseEvent handleGetLeaderboard(String dateOrScope) {
        return handleGetLeaderboard(dateOrScope, null, null);
    }

    private APIGatewayProxyResponseEvent handleGetLeaderboard(String dateOrScope, String scopeParam, String modeParam) {
        if (dynamoDbClient == null) {
            return response(200, List.of());
        }

        String cleanDate = (dateOrScope != null && !dateOrScope.isBlank())
                ? dateOrScope.replaceFirst("^daily-", "")
                : LocalDate.now(ZoneOffset.UTC).toString();
        String mode = (modeParam == null || modeParam.isBlank()) ? "six-degrees" : modeParam.toLowerCase();
        boolean isAllTime = "all-time".equalsIgnoreCase(cleanDate)
                || "all-time".equalsIgnoreCase(scopeParam)
                || "global-xp".equalsIgnoreCase(mode);

        String gsi1pk;
        if ("global-xp".equals(mode)) {
            gsi1pk = "LEADERBOARD#ALL_TIME";
        } else if (isAllTime) {
            gsi1pk = "LEADERBOARD#" + mode + "#ALL_TIME";
        } else if ("six-degrees".equals(mode)) {
            gsi1pk = "LEADERBOARD#" + cleanDate;
        } else {
            gsi1pk = "LEADERBOARD#" + mode + "#" + cleanDate;
        }

        QueryRequest query = QueryRequest.builder()
                .tableName(tableName)
                .indexName("GSI1")
                .keyConditionExpression("GSI1PK = :pk")
                .expressionAttributeValues(Map.of(
                        ":pk", AttributeValue.fromS(gsi1pk)
                ))
                .scanIndexForward(true)
                .limit(50)
                .build();

        var response = dynamoDbClient.query(query);
        Map<String, LeaderboardEntry> entryMap = new java.util.LinkedHashMap<>();

        for (var item : response.items()) {
            String uid = item.containsKey("userId") ? item.get("userId").s() : "";
            String uname = item.containsKey("username") ? item.get("username").s() : "";
            if (uid.isBlank() || uid.startsWith("guest") || uname.toLowerCase().contains("guest")) {
                continue;
            }
            if (item.containsKey("gameMode")) {
                String itemMode = item.get("gameMode").s();
                if (!"global-xp".equals(mode) && !itemMode.isBlank() && !mode.equalsIgnoreCase(itemMode)) {
                    continue;
                }
            }
            String displayUname = !uname.isBlank() ? uname : uid;
            String dedupKey = displayUname.toLowerCase();
            LeaderboardEntry candidate = new LeaderboardEntry(
                    uid,
                    displayUname,
                    item.containsKey("score") ? Long.parseLong(item.get("score").n()) : 0L,
                    item.containsKey("moves") ? Integer.parseInt(item.get("moves").n()) : 0,
                    item.containsKey("durationSeconds") ? Long.parseLong(item.get("durationSeconds").n()) : 0L,
                    item.containsKey("isPro") && item.get("isPro").bool() != null ? item.get("isPro").bool() : false,
                    item.containsKey("updatedAt") ? item.get("updatedAt").s() : "",
                    item.containsKey("usedHint") && Boolean.TRUE.equals(item.get("usedHint").bool())
            );
            LeaderboardEntry prev = entryMap.get(dedupKey);
            if (prev == null || isBetterLeaderboardEntry(candidate, prev, mode, isAllTime)) {
                entryMap.put(dedupKey, candidate);
            }
        }

        if (isAllTime && "six-degrees".equals(mode) && entryMap.isEmpty()) {
            try {
                QueryRequest fallbackQuery = QueryRequest.builder()
                        .tableName(tableName)
                        .indexName("GSI1")
                        .keyConditionExpression("GSI1PK = :pk")
                        .expressionAttributeValues(Map.of(
                                ":pk", AttributeValue.fromS("LEADERBOARD#ALL_TIME")
                        ))
                        .scanIndexForward(true)
                        .limit(50)
                        .build();
                var fallbackRes = dynamoDbClient.query(fallbackQuery);
                for (var item : fallbackRes.items()) {
                    String uid = item.containsKey("userId") ? item.get("userId").s() : "";
                    String uname = item.containsKey("username") ? item.get("username").s() : "";
                    if (uid.isBlank() || uid.startsWith("guest") || uname.toLowerCase().contains("guest")) {
                        continue;
                    }
                    String displayUname = !uname.isBlank() ? uname : uid;
                    String dedupKey = displayUname.toLowerCase();
                    LeaderboardEntry candidate = new LeaderboardEntry(
                            uid,
                            displayUname,
                            item.containsKey("score") ? Long.parseLong(item.get("score").n()) : 0L,
                            item.containsKey("moves") ? Integer.parseInt(item.get("moves").n()) : 0,
                            item.containsKey("durationSeconds") ? Long.parseLong(item.get("durationSeconds").n()) : 0L,
                            item.containsKey("isPro") && item.get("isPro").bool() != null ? item.get("isPro").bool() : false,
                            item.containsKey("updatedAt") ? item.get("updatedAt").s() : ""
                    );
                    LeaderboardEntry prev = entryMap.get(dedupKey);
                    if (prev == null || candidate.score() > prev.score()) {
                        entryMap.put(dedupKey, candidate);
                    }
                }
            } catch (Exception ignored) {}
        }

        if (isAllTime && "global-xp".equals(mode)) {
            try {
                var reg = dynamoDbClient.getItem(GetItemRequest.builder()
                        .tableName(tableName)
                        .key(Map.of("PK", AttributeValue.fromS("ADMIN#USERS"), "SK", AttributeValue.fromS("REGISTRY")))
                        .build());
                if (reg.hasItem() && reg.item().containsKey("userIds")) {
                    for (String uid : reg.item().get("userIds").ss()) {
                        if (uid.startsWith("guest")) continue;
                        var profRes = dynamoDbClient.getItem(GetItemRequest.builder()
                                .tableName(tableName)
                                .key(Map.of("PK", AttributeValue.fromS("USER#" + uid), "SK", AttributeValue.fromS("PROFILE")))
                                .build());
                        if (profRes.hasItem() && profRes.item() != null) {
                            var p = profRes.item();
                            long totalScore = p.containsKey("totalScore") ? Long.parseLong(p.get("totalScore").n()) : 0L;
                            int gamesWon = p.containsKey("gamesWon") ? Integer.parseInt(p.get("gamesWon").n()) : 0;
                            if (totalScore > 0 || gamesWon > 0) {
                                String uname = p.containsKey("username") ? p.get("username").s() : "Cinephile";
                                String dedupKey = uname.toLowerCase();
                                boolean isPro = p.containsKey("tier") && "PRO".equalsIgnoreCase(p.get("tier").s());
                                String updatedAt = p.containsKey("updatedAt") ? p.get("updatedAt").s() : "";
                                LeaderboardEntry candidate = new LeaderboardEntry(uid, uname, totalScore, Math.max(1, gamesWon), 0L, isPro, updatedAt);
                                LeaderboardEntry prev = entryMap.get(dedupKey);
                                if (prev == null || candidate.score() > prev.score()) {
                                    entryMap.put(dedupKey, candidate);
                                }
                            }
                        }
                    }
                }
            } catch (Exception ignored) {}
        }

        List<LeaderboardEntry> entries = new ArrayList<>(entryMap.values());
        entries.sort((a, b) -> compareLeaderboardEntries(a, b, mode, isAllTime));

        return response(200, entries);
    }

    private boolean isBetterLeaderboardEntry(LeaderboardEntry candidate, LeaderboardEntry existing, String mode, boolean isAllTime) {
        return compareLeaderboardEntries(candidate, existing, mode, isAllTime) < 0;
    }

    private int compareLeaderboardEntries(LeaderboardEntry a, LeaderboardEntry b, String mode, boolean isAllTime) {
        long aDur = a.durationSeconds() > 0 ? a.durationSeconds() : Long.MAX_VALUE;
        long bDur = b.durationSeconds() > 0 ? b.durationSeconds() : Long.MAX_VALUE;
        if (isAllTime) {
            int scoreCmp = Long.compare(b.score(), a.score());
            if (scoreCmp != 0) return scoreCmp;
            int movesCmp = Integer.compare(b.moves(), a.moves());
            if (movesCmp != 0) return movesCmp;
            return Long.compare(aDur, bDur);
        }
        if ("box-office".equalsIgnoreCase(mode)) {
            int scoreCmp = Long.compare(b.score(), a.score());
            if (scoreCmp != 0) return scoreCmp;
            int movesCmp = Integer.compare(b.moves(), a.moves());
            if (movesCmp != 0) return movesCmp;
            return Long.compare(aDur, bDur);
        }
        if ("timecode".equalsIgnoreCase(mode)) {
            int aEff = (a.moves() > 0 ? a.moves() : 9999) + (a.usedHint() ? 1 : 0);
            int bEff = (b.moves() > 0 ? b.moves() : 9999) + (b.usedHint() ? 1 : 0);
            int effCmp = Integer.compare(aEff, bEff);
            if (effCmp != 0) return effCmp;
            int hintCmp = Boolean.compare(a.usedHint(), b.usedHint());
            if (hintCmp != 0) return hintCmp;
            int durCmp = Long.compare(aDur, bDur);
            if (durCmp != 0) return durCmp;
            return Long.compare(b.score(), a.score());
        }
        int aMoves = a.moves() > 0 ? a.moves() : Integer.MAX_VALUE;
        int bMoves = b.moves() > 0 ? b.moves() : Integer.MAX_VALUE;
        int movesCmp = Integer.compare(aMoves, bMoves);
        if (movesCmp != 0) return movesCmp;
        int durCmp = Long.compare(aDur, bDur);
        if (durCmp != 0) return durCmp;
        return Long.compare(b.score(), a.score());
    }

    public record AuthenticatedUser(String userId, String username) {}

    private AuthenticatedUser extractAuthenticatedUser(APIGatewayProxyRequestEvent request) {
        if (request == null) return null;

        if (request.getRequestContext() != null && request.getRequestContext().getAuthorizer() != null) {
            Map<String, Object> authorizer = request.getRequestContext().getAuthorizer();
            Map<String, Object> claims = null;
            if (authorizer.get("jwt") instanceof Map<?, ?> jwtMap && jwtMap.get("claims") instanceof Map<?, ?> cMap) {
                claims = (Map<String, Object>) cMap;
            } else if (authorizer.get("claims") instanceof Map<?, ?> cMap) {
                claims = (Map<String, Object>) cMap;
            }

            if (claims != null) {
                String sub = (String) claims.get("sub");
                String nickname = (String) claims.get("nickname");
                if (nickname == null || nickname.isBlank()) {
                    nickname = (String) claims.get("cognito:username");
                }
                if (sub != null && !sub.isBlank() && !sub.startsWith("guest")) {
                    return new AuthenticatedUser(sub, (nickname != null && !nickname.isBlank()) ? nickname : "Cinephile");
                }
            }
        }

        String authHeader = getHeader(request, "Authorization");
        if (authHeader != null && authHeader.regionMatches(true, 0, "Bearer ", 0, 7)) {
            String token = authHeader.substring(7).trim();
            try {
                String[] parts = token.split("\\.");
                if (parts.length >= 2) {
                    byte[] decoded = Base64.getUrlDecoder().decode(parts[1]);
                    JsonNode node = objectMapper.readTree(decoded);
                    if (node.has("sub")) {
                        String sub = node.get("sub").asText();
                        String nickname = node.has("nickname") ? node.get("nickname").asText() : null;
                        if (nickname == null && node.has("cognito:username")) {
                            nickname = node.get("cognito:username").asText();
                        }
                        if (sub != null && !sub.isBlank() && !sub.startsWith("guest")) {
                            return new AuthenticatedUser(sub, (nickname != null && !nickname.isBlank()) ? nickname : "Cinephile");
                        }
                    }
                }
            } catch (Exception e) {
                log.warn("Failed to parse Authorization Bearer token payload: {}", e.getMessage());
            }
        }

        if (request.getBody() != null && !request.getBody().isBlank()) {
            try {
                JsonNode bodyNode = objectMapper.readTree(request.getBody());
                if (bodyNode.has("userId")) {
                    String uid = bodyNode.get("userId").asText("");
                    String uname = bodyNode.has("username") ? bodyNode.get("username").asText("") : "";
                    if (!uid.isBlank() && !uid.startsWith("guest") && !uname.toLowerCase().contains("guest")) {
                        return new AuthenticatedUser(uid, !uname.isBlank() ? uname : "Cinephile");
                    }
                }
            } catch (Exception ignored) {}
        }

        return null;
    }

    private APIGatewayProxyResponseEvent handleSubmitGame(APIGatewayProxyRequestEvent request) throws Exception {
        String idempotencyKey = getHeader(request, "Idempotency-Key");
        if (idempotencyKey == null || idempotencyKey.isBlank()) {
            return response(400, Map.of("error", "Header 'Idempotency-Key' is required."));
        }

        AuthenticatedUser authUser = extractAuthenticatedUser(request);
        if (authUser == null) {
            return response(401, Map.of(
                    "valid", false,
                    "error", "Unauthorized: Leaderboard submissions require an authenticated account."
            ));
        }

        boolean lockAcquired = idempotencyService.tryAcquireLock(idempotencyKey, Duration.ofHours(24));
        if (!lockAcquired) {
            Optional<IdempotencyRecord> existing = idempotencyService.getRecord(idempotencyKey);
            if (existing.isPresent()) {
                IdempotencyRecord record = existing.get();
                if (record.status() == IdempotencyStatus.COMPLETED && record.responseBody() != null) {
                    return responseRaw(200, record.responseBody());
                }
            }
            return response(409, Map.of("error", "Request with this Idempotency-Key is currently in progress."));
        }

        JsonNode bodyNode = objectMapper.readTree(request.getBody());
        String gameMode = bodyNode.has("gameMode") && !bodyNode.get("gameMode").asText().isBlank()
                ? bodyNode.get("gameMode").asText("six-degrees").toLowerCase()
                : "six-degrees";
        String submittedDate = bodyNode.has("date") ? bodyNode.get("date").asText("") : "";
        boolean hasPath = bodyNode.has("path") && bodyNode.get("path").isArray() && !bodyNode.get("path").isEmpty();

        if (!"six-degrees".equalsIgnoreCase(gameMode) || (!hasPath && (bodyNode.has("moves") || bodyNode.has("hops")))) {
            boolean won = !bodyNode.has("won") || bodyNode.get("won").asBoolean(true);
            int moves = bodyNode.has("moves")
                    ? bodyNode.get("moves").asInt(1)
                    : (bodyNode.has("hops") ? bodyNode.get("hops").asInt(1) : 1);
            long durationSeconds = bodyNode.has("durationSeconds") ? bodyNode.get("durationSeconds").asLong(0L) : 0L;
            long defaultScore = !won
                    ? 0L
                    : ("six-degrees".equalsIgnoreCase(gameMode)
                            ? Math.max(100L, 10_000L - (long) Math.max(0, moves - 1) * 1_200L - Math.min(durationSeconds * 20L, 4_000L))
                            : 1000L);
            long score = !won ? 0L : (bodyNode.has("score") ? bodyNode.get("score").asLong(defaultScore) : defaultScore);
            ValidationResult arcadeResult = new ValidationResult(true, moves, score, (won ? "Completed " : "Recorded ") + gameMode);
            GameSubmission arcadeSub = new GameSubmission(authUser.userId(), gameMode, gameMode, List.of(), durationSeconds);
            int updatedStreak = saveGameSessionAndOutboxEvent(arcadeSub, arcadeResult, authUser, gameMode, submittedDate, bodyNode);

            Map<String, Object> responseData = new HashMap<>();
            responseData.put("valid", true);
            responseData.put("won", won);
            responseData.put("moves", moves);
            responseData.put("score", score);
            responseData.put("message", arcadeResult.message());
            responseData.put("streak", updatedStreak);

            String successJson = objectMapper.writeValueAsString(responseData);
            idempotencyService.markCompleted(idempotencyKey, successJson);
            return response(200, responseData);
        }

        GameSubmission submission = objectMapper.readValue(request.getBody(), GameSubmission.class);
        ValidationResult result = validator.validate(submission);

        if (!result.valid()) {
            String failureJson = objectMapper.writeValueAsString(result);
            idempotencyService.markCompleted(idempotencyKey, failureJson);
            return response(400, result);
        }

        int updatedStreak = saveGameSessionAndOutboxEvent(submission, result, authUser, "six-degrees", submittedDate, bodyNode);

        Map<String, Object> responseData = new HashMap<>();
        responseData.put("valid", true);
        responseData.put("moves", result.moves());
        responseData.put("score", result.score());
        responseData.put("message", result.message());
        responseData.put("streak", updatedStreak);

        String successJson = objectMapper.writeValueAsString(responseData);
        idempotencyService.markCompleted(idempotencyKey, successJson);

        return response(200, responseData);
    }

    private int saveGameSessionAndOutboxEvent(
            GameSubmission submission,
            ValidationResult result,
            AuthenticatedUser authUser,
            String gameMode,
            String submittedDate,
            JsonNode bodyNode
    ) throws Exception {
        if (dynamoDbClient == null) return 1;
        LocalDate todayUtc = LocalDate.now(ZoneOffset.UTC);
        String todayStr = todayUtc.toString();
        String yesterdayStr = todayUtc.minusDays(1).toString();
        String dateStr = (submittedDate != null && !submittedDate.isBlank())
                ? submittedDate.replaceFirst("^daily-", "")
                : todayStr;
        String mode = (gameMode == null || gameMode.isBlank()) ? "six-degrees" : gameMode.toLowerCase();
        String sessionId = UUID.randomUUID().toString();
        String eventId = UUID.randomUUID().toString();
        String timestamp = Instant.now().toString();

        String username = authUser.username();
        boolean isPro = false;
        int currentStreak = 0;
        int longestStreak = 0;
        long existingTotalScore = 0L;
        int existingGamesWon = 0;
        String lastCompletedDate = null;

        try {
            var profileRes = dynamoDbClient.getItem(GetItemRequest.builder()
                    .tableName(tableName)
                    .key(Map.of(
                            "PK", AttributeValue.fromS("USER#" + authUser.userId()),
                            "SK", AttributeValue.fromS("PROFILE")
                    ))
                    .build());
            if (profileRes.hasItem() && profileRes.item() != null) {
                Map<String, AttributeValue> item = profileRes.item();
                if (item.containsKey("username") && !item.get("username").s().isBlank()) {
                    username = item.get("username").s();
                }
                if (item.containsKey("tier")) {
                    isPro = "PRO".equalsIgnoreCase(item.get("tier").s());
                }
                if (item.containsKey("streak")) {
                    currentStreak = Integer.parseInt(item.get("streak").n());
                }
                if (item.containsKey("longestStreak")) {
                    longestStreak = Integer.parseInt(item.get("longestStreak").n());
                }
                if (item.containsKey("totalScore")) {
                    existingTotalScore = Long.parseLong(item.get("totalScore").n());
                }
                if (item.containsKey("gamesWon")) {
                    existingGamesWon = Integer.parseInt(item.get("gamesWon").n());
                }
                if (item.containsKey("lastCompletedDate")) {
                    lastCompletedDate = item.get("lastCompletedDate").s();
                }
            }
        } catch (Exception e) {
            log.warn("Failed to lookup profile for userId {}: {}", authUser.userId(), e.getMessage());
        }

        int newStreak;
        if (todayStr.equals(lastCompletedDate)) {
            newStreak = Math.max(1, currentStreak);
        } else if (yesterdayStr.equals(lastCompletedDate)) {
            newStreak = currentStreak + 1;
        } else {
            newStreak = 1;
        }
        longestStreak = Math.max(longestStreak, newStreak);

        String dailyLbPk = "six-degrees".equals(mode)
                ? "LEADERBOARD#" + dateStr
                : "LEADERBOARD#" + mode + "#" + dateStr;

        boolean submittedWon = bodyNode == null || !bodyNode.has("won") || bodyNode.get("won").asBoolean(true);
        boolean submittedForfeited = bodyNode != null && bodyNode.has("forfeited") && bodyNode.get("forfeited").asBoolean(false);
        boolean submittedUsedHint = bodyNode != null && bodyNode.has("usedHint") && bodyNode.get("usedHint").isBoolean() && bodyNode.get("usedHint").asBoolean();
        boolean alreadyCompletedDaily = false;
        long bestDailyScore = submittedWon ? result.score() : 0L;
        int bestDailyMoves = result.moves();
        long bestDailyDuration = submission.durationSeconds();
        boolean bestDailyUsedHint = submittedUsedHint;
        long scoreDelta = submittedWon ? result.score() : 0L;
        int gamesDelta = submittedWon ? 1 : 0;

        try {
            var existingDailyRes = dynamoDbClient.getItem(GetItemRequest.builder()
                    .tableName(tableName)
                    .key(Map.of(
                            "PK", AttributeValue.fromS(dailyLbPk),
                            "SK", AttributeValue.fromS("USER#" + authUser.userId())
                    ))
                    .build());
            if (existingDailyRes.hasItem() && existingDailyRes.item() != null && !existingDailyRes.item().isEmpty()) {
                Map<String, AttributeValue> exDaily = existingDailyRes.item();
                String exMode = exDaily.containsKey("gameMode") ? exDaily.get("gameMode").s() : mode;
                if (mode.equalsIgnoreCase(exMode)) {
                    alreadyCompletedDaily = true;
                    if (!submittedWon) {
                        return currentStreak;
                    }
                    long prevScore = exDaily.containsKey("score") ? Long.parseLong(exDaily.get("score").n()) : 0L;
                    int prevMoves = exDaily.containsKey("moves") ? Integer.parseInt(exDaily.get("moves").n()) : 99;
                    long prevDur = exDaily.containsKey("durationSeconds") ? Long.parseLong(exDaily.get("durationSeconds").n()) : Long.MAX_VALUE;
                    boolean prevHint = exDaily.containsKey("usedHint") && Boolean.TRUE.equals(exDaily.get("usedHint").bool());
                    LeaderboardEntry prevEntry = new LeaderboardEntry(authUser.userId(), username, prevScore, prevMoves, prevDur, isPro, "", prevHint);
                    LeaderboardEntry currEntry = new LeaderboardEntry(authUser.userId(), username, result.score(), result.moves(), submission.durationSeconds(), isPro, "", submittedUsedHint);
                    if (isBetterLeaderboardEntry(currEntry, prevEntry, mode, false)) {
                        bestDailyScore = result.score();
                        bestDailyMoves = result.moves();
                        bestDailyDuration = submission.durationSeconds();
                        bestDailyUsedHint = submittedUsedHint;
                        scoreDelta = Math.max(0L, result.score() - prevScore);
                    } else {
                        bestDailyScore = prevScore;
                        bestDailyMoves = prevMoves;
                        bestDailyDuration = prevDur;
                        bestDailyUsedHint = prevHint;
                        scoreDelta = 0L;
                    }
                    gamesDelta = 0;
                }
            }
        } catch (Exception ignored) {}

        Map<String, AttributeValue> sessionItem = new HashMap<>();
        sessionItem.put("PK", AttributeValue.fromS("USER#" + authUser.userId()));
        sessionItem.put("SK", AttributeValue.fromS("SESSION#" + dateStr + "#" + mode));
        sessionItem.put("GSI1PK", AttributeValue.fromS("GAME#" + dateStr));
        sessionItem.put("GSI1SK", AttributeValue.fromS("SCORE#" + String.format("%06d", bestDailyScore)));
        sessionItem.put("Type", AttributeValue.fromS("SESSION"));
        sessionItem.put("userId", AttributeValue.fromS(authUser.userId()));
        sessionItem.put("username", AttributeValue.fromS(username));
        sessionItem.put("gameMode", AttributeValue.fromS(mode));
        sessionItem.put("won", AttributeValue.fromBool(submittedWon));
        sessionItem.put("forfeited", AttributeValue.fromBool(submittedForfeited));
        sessionItem.put("score", AttributeValue.fromN(String.valueOf(bestDailyScore)));
        sessionItem.put("moves", AttributeValue.fromN(String.valueOf(bestDailyMoves)));
        sessionItem.put("durationSeconds", AttributeValue.fromN(String.valueOf(bestDailyDuration)));
        String startId = submission.startActorId() != null ? submission.startActorId() : mode;
        String targetId = submission.targetActorId() != null ? submission.targetActorId() : mode;
        sessionItem.put("startActorId", AttributeValue.fromS(startId));
        sessionItem.put("targetActorId", AttributeValue.fromS(targetId));
        String startName = bodyNode != null && bodyNode.has("startActorName") ? bodyNode.get("startActorName").asText("") : "";
        String targetName = bodyNode != null && bodyNode.has("targetActorName") ? bodyNode.get("targetActorName").asText("") : "";
        if (startName.isBlank() && "six-degrees".equals(mode) && !startId.equals(mode)) {
            startName = dataProvider.findActorById(startId).map(Actor::name).orElse("");
        }
        if (targetName.isBlank() && "six-degrees".equals(mode) && !targetId.equals(mode)) {
            targetName = dataProvider.findActorById(targetId).map(Actor::name).orElse("");
        }
        if (!startName.isBlank()) sessionItem.put("startActorName", AttributeValue.fromS(startName));
        if (!targetName.isBlank()) sessionItem.put("targetActorName", AttributeValue.fromS(targetName));
        if (bodyNode != null) {
            if (bodyNode.has("subMode") && !bodyNode.get("subMode").asText("").isBlank()) {
                sessionItem.put("subMode", AttributeValue.fromS(bodyNode.get("subMode").asText()));
            }
            if (bodyNode.has("optimalHops") && bodyNode.get("optimalHops").isNumber()) {
                sessionItem.put("optimalHops", AttributeValue.fromN(String.valueOf(bodyNode.get("optimalHops").asInt())));
            }
            if (bodyNode.has("matchedOtara") && bodyNode.get("matchedOtara").isBoolean()) {
                sessionItem.put("matchedOtara", AttributeValue.fromBool(bodyNode.get("matchedOtara").asBoolean()));
            }
            if (bodyNode.has("usedHint") && bodyNode.get("usedHint").isBoolean()) {
                sessionItem.put("usedHint", AttributeValue.fromBool(bodyNode.get("usedHint").asBoolean()));
            }
            if (bodyNode.has("undos") && bodyNode.get("undos").isNumber()) {
                sessionItem.put("undos", AttributeValue.fromN(String.valueOf(bodyNode.get("undos").asInt())));
            }
            JsonNode movieNode = bodyNode.has("targetMovie") && bodyNode.get("targetMovie").isObject()
                    ? bodyNode.get("targetMovie")
                    : null;
            String mTitle = movieNode != null && movieNode.has("title")
                    ? movieNode.get("title").asText("")
                    : (bodyNode.has("targetMovieTitle") ? bodyNode.get("targetMovieTitle").asText("") : "");
            String mYear = movieNode != null && movieNode.has("year")
                    ? movieNode.get("year").asText("")
                    : (bodyNode.has("targetMovieYear") ? bodyNode.get("targetMovieYear").asText("") : "");
            String mDir = movieNode != null && movieNode.has("director")
                    ? movieNode.get("director").asText("")
                    : (bodyNode.has("targetMovieDirector") ? bodyNode.get("targetMovieDirector").asText("") : "");
            String mPoster = movieNode != null && movieNode.has("posterPath")
                    ? movieNode.get("posterPath").asText("")
                    : (bodyNode.has("targetMoviePosterPath") ? bodyNode.get("targetMoviePosterPath").asText("") : "");
            if (!mTitle.isBlank()) sessionItem.put("targetMovieTitle", AttributeValue.fromS(mTitle));
            if (!mYear.isBlank()) sessionItem.put("targetMovieYear", AttributeValue.fromS(mYear));
            if (!mDir.isBlank()) sessionItem.put("targetMovieDirector", AttributeValue.fromS(mDir));
            if (!mPoster.isBlank()) sessionItem.put("targetMoviePosterPath", AttributeValue.fromS(mPoster));
        }
        sessionItem.put("createdAt", AttributeValue.fromS(timestamp));

        Map<String, Object> eventPayload = new HashMap<>();
        eventPayload.put("eventId", eventId);
        eventPayload.put("userId", authUser.userId());
        eventPayload.put("username", username);
        eventPayload.put("isPro", isPro);
        eventPayload.put("date", dateStr);
        eventPayload.put("gameMode", mode);
        eventPayload.put("score", bestDailyScore);
        eventPayload.put("moves", bestDailyMoves);
        eventPayload.put("durationSeconds", bestDailyDuration);
        eventPayload.put("streak", newStreak);
        eventPayload.put("timestamp", timestamp);
        eventPayload.put("alreadyAggregated", true);
        String payloadJson = objectMapper.writeValueAsString(eventPayload);

        Map<String, AttributeValue> outboxItem = new HashMap<>();
        outboxItem.put("PK", AttributeValue.fromS("OUTBOX#" + eventId));
        outboxItem.put("SK", AttributeValue.fromS("TIMESTAMP#" + timestamp));
        outboxItem.put("Type", AttributeValue.fromS("OUTBOX"));
        outboxItem.put("EventType", AttributeValue.fromS("GameCompleted"));
        outboxItem.put("Payload", AttributeValue.fromS(payloadJson));
        outboxItem.put("Status", AttributeValue.fromS("PENDING"));

        String invertedScore = String.format("%08d", Math.max(0, 99_999_999L - bestDailyScore));
        Map<String, AttributeValue> leaderboardItem = new HashMap<>();
        leaderboardItem.put("PK", AttributeValue.fromS(dailyLbPk));
        leaderboardItem.put("SK", AttributeValue.fromS("USER#" + authUser.userId()));
        leaderboardItem.put("GSI1PK", AttributeValue.fromS(dailyLbPk));
        leaderboardItem.put("GSI1SK", AttributeValue.fromS("SCORE#" + invertedScore));
        leaderboardItem.put("Type", AttributeValue.fromS("LEADERBOARD_ENTRY"));
        leaderboardItem.put("userId", AttributeValue.fromS(authUser.userId()));
        leaderboardItem.put("username", AttributeValue.fromS(username));
        leaderboardItem.put("gameMode", AttributeValue.fromS(mode));
        leaderboardItem.put("score", AttributeValue.fromN(String.valueOf(bestDailyScore)));
        leaderboardItem.put("moves", AttributeValue.fromN(String.valueOf(bestDailyMoves)));
        leaderboardItem.put("durationSeconds", AttributeValue.fromN(String.valueOf(bestDailyDuration)));
        leaderboardItem.put("usedHint", AttributeValue.fromBool(bestDailyUsedHint));
        leaderboardItem.put("isPro", AttributeValue.fromBool(isPro));
        leaderboardItem.put("updatedAt", AttributeValue.fromS(timestamp));

        List<TransactWriteItem> txItems = new ArrayList<>();
        txItems.add(TransactWriteItem.builder().put(Put.builder().tableName(tableName).item(sessionItem).build()).build());
        if (submittedWon) {
            txItems.add(TransactWriteItem.builder().put(Put.builder().tableName(tableName).item(outboxItem).build()).build());
            txItems.add(TransactWriteItem.builder().put(Put.builder().tableName(tableName).item(leaderboardItem).build()).build());
        }

        Map<String, AttributeValue> profileKey = Map.of(
                "PK", AttributeValue.fromS("USER#" + authUser.userId()),
                "SK", AttributeValue.fromS("PROFILE")
        );
        if (submittedWon) {
            Map<String, AttributeValue> profileValues = Map.of(
                    ":gamesDelta", AttributeValue.fromN(String.valueOf(gamesDelta)),
                    ":scoreDelta", AttributeValue.fromN(String.valueOf(scoreDelta)),
                    ":streak", AttributeValue.fromN(String.valueOf(newStreak)),
                    ":longestStreak", AttributeValue.fromN(String.valueOf(longestStreak)),
                    ":lastDate", AttributeValue.fromS(todayStr),
                    ":updatedAt", AttributeValue.fromS(timestamp),
                    ":uname", AttributeValue.fromS(username)
            );
            txItems.add(TransactWriteItem.builder()
                    .update(Update.builder()
                            .tableName(tableName)
                            .key(profileKey)
                            .updateExpression("SET username = if_not_exists(username, :uname), streak = :streak, longestStreak = :longestStreak, lastCompletedDate = :lastDate, updatedAt = :updatedAt ADD gamesPlayed :gamesDelta, gamesWon :gamesDelta, totalScore :scoreDelta")
                            .expressionAttributeValues(profileValues)
                            .build())
                    .build());
        } else {
            Map<String, AttributeValue> profileValues = Map.of(
                    ":playedDelta", AttributeValue.fromN("1"),
                    ":updatedAt", AttributeValue.fromS(timestamp),
                    ":uname", AttributeValue.fromS(username)
            );
            txItems.add(TransactWriteItem.builder()
                    .update(Update.builder()
                            .tableName(tableName)
                            .key(profileKey)
                            .updateExpression("SET username = if_not_exists(username, :uname), updatedAt = :updatedAt ADD gamesPlayed :playedDelta")
                            .expressionAttributeValues(profileValues)
                            .build())
                    .build());
        }

        TransactWriteItemsRequest txRequest = TransactWriteItemsRequest.builder()
                .transactItems(txItems)
                .build();

        dynamoDbClient.transactWriteItems(txRequest);

        if (!submittedWon) {
            try {
                dynamoDbClient.updateItem(UpdateItemRequest.builder()
                        .tableName(tableName)
                        .key(Map.of("PK", AttributeValue.fromS("ADMIN#USERS"), "SK", AttributeValue.fromS("REGISTRY")))
                        .updateExpression("ADD userIds :uidSet")
                        .expressionAttributeValues(Map.of(":uidSet", AttributeValue.builder().ss(authUser.userId()).build()))
                        .build());
            } catch (Exception ignored) {}
            return currentStreak;
        }

        try {
            long newTotalScore = existingTotalScore + scoreDelta;
            int newGamesWon = Math.max(1, existingGamesWon + gamesDelta);
            String invertedAllTime = String.format("%010d", Math.max(0, 999_999_999L - newTotalScore));
            Map<String, AttributeValue> allTimeItem = new HashMap<>();
            allTimeItem.put("PK", AttributeValue.fromS("LEADERBOARD#ALL_TIME"));
            allTimeItem.put("SK", AttributeValue.fromS("USER#" + authUser.userId()));
            allTimeItem.put("GSI1PK", AttributeValue.fromS("LEADERBOARD#ALL_TIME"));
            allTimeItem.put("GSI1SK", AttributeValue.fromS("SCORE#" + invertedAllTime));
            allTimeItem.put("Type", AttributeValue.fromS("LEADERBOARD_ALL_TIME"));
            allTimeItem.put("userId", AttributeValue.fromS(authUser.userId()));
            allTimeItem.put("username", AttributeValue.fromS(username));
            allTimeItem.put("score", AttributeValue.fromN(String.valueOf(newTotalScore)));
            allTimeItem.put("moves", AttributeValue.fromN(String.valueOf(newGamesWon)));
            allTimeItem.put("durationSeconds", AttributeValue.fromN(String.valueOf(bestDailyDuration)));
            allTimeItem.put("isPro", AttributeValue.fromBool(isPro));
            allTimeItem.put("updatedAt", AttributeValue.fromS(timestamp));
            dynamoDbClient.putItem(PutItemRequest.builder().tableName(tableName).item(allTimeItem).build());

            String modeAllTimePk = "LEADERBOARD#" + mode + "#ALL_TIME";
            long prevModeScore = 0L;
            int prevModeWins = 0;
            try {
                var exModeAllTime = dynamoDbClient.getItem(GetItemRequest.builder()
                        .tableName(tableName)
                        .key(Map.of(
                                "PK", AttributeValue.fromS(modeAllTimePk),
                                "SK", AttributeValue.fromS("USER#" + authUser.userId())
                        ))
                        .build());
                if (exModeAllTime.hasItem() && exModeAllTime.item() != null && !exModeAllTime.item().isEmpty()) {
                    var mItem = exModeAllTime.item();
                    if (mItem.containsKey("score")) prevModeScore = Long.parseLong(mItem.get("score").n());
                    if (mItem.containsKey("moves")) prevModeWins = Integer.parseInt(mItem.get("moves").n());
                }
            } catch (Exception ignored) {}

            long newModeScore = alreadyCompletedDaily && prevModeScore > 0
                    ? prevModeScore + scoreDelta
                    : prevModeScore + bestDailyScore;
            int newModeWins = alreadyCompletedDaily && prevModeWins > 0
                    ? prevModeWins
                    : prevModeWins + 1;
            String invertedModeAllTime = String.format("%010d", Math.max(0, 999_999_999L - newModeScore));

            Map<String, AttributeValue> modeAllTimeItem = new HashMap<>(allTimeItem);
            modeAllTimeItem.put("PK", AttributeValue.fromS(modeAllTimePk));
            modeAllTimeItem.put("GSI1PK", AttributeValue.fromS(modeAllTimePk));
            modeAllTimeItem.put("gameMode", AttributeValue.fromS(mode));
            modeAllTimeItem.put("score", AttributeValue.fromN(String.valueOf(newModeScore)));
            modeAllTimeItem.put("moves", AttributeValue.fromN(String.valueOf(newModeWins)));
            modeAllTimeItem.put("GSI1SK", AttributeValue.fromS("SCORE#" + invertedModeAllTime));
            dynamoDbClient.putItem(PutItemRequest.builder().tableName(tableName).item(modeAllTimeItem).build());

            dynamoDbClient.updateItem(UpdateItemRequest.builder()
                    .tableName(tableName)
                    .key(Map.of("PK", AttributeValue.fromS("ADMIN#USERS"), "SK", AttributeValue.fromS("REGISTRY")))
                    .updateExpression("ADD userIds :uidSet")
                    .expressionAttributeValues(Map.of(":uidSet", AttributeValue.builder().ss(authUser.userId()).build()))
                    .build());
        } catch (Exception ignored) {}

        return newStreak;
    }

    private APIGatewayProxyResponseEvent handleCreateDuel(APIGatewayProxyRequestEvent request) {
        if (dynamoDbClient == null) {
            return response(500, Map.of("error", "Database not configured"));
        }

        try {
            AuthenticatedUser authUser = extractAuthenticatedUser(request);
            CreateDuelRequest req = (request.getBody() != null && !request.getBody().isBlank())
                    ? objectMapper.readValue(request.getBody(), CreateDuelRequest.class)
                    : new CreateDuelRequest(null, null, null);

            String hostUserId = (req.hostUserId() != null && !req.hostUserId().isBlank())
                    ? req.hostUserId().trim()
                    : (authUser != null ? authUser.userId() : "host-" + UUID.randomUUID().toString().substring(0, 8));

            String hostUsername = (req.hostNickname() != null && !req.hostNickname().isBlank())
                    ? req.hostNickname().trim()
                    : (authUser != null ? authUser.username() : "Host Cinephile");

            Actor startActor;
            Actor targetActor;
            int optimalHops;

            if (req.startActorId() != null && !req.startActorId().isBlank()
                    && req.targetActorId() != null && !req.targetActorId().isBlank()) {
                String fallbackStartName = (req.startActorName() != null && !req.startActorName().isBlank())
                        ? req.startActorName() : "Unknown Actor";
                String fallbackTargetName = (req.targetActorName() != null && !req.targetActorName().isBlank())
                        ? req.targetActorName() : "Unknown Actor";

                startActor = dataProvider.findActorById(req.startActorId())
                        .orElse(new Actor(req.startActorId(), fallbackStartName, 0.0, req.startActorImage()));
                targetActor = dataProvider.findActorById(req.targetActorId())
                        .orElse(new Actor(req.targetActorId(), fallbackTargetName, 0.0, req.targetActorImage()));

                ShortestPathResult path = bfsFinder.findShortestPath(req.startActorId(), req.targetActorId());
                optimalHops = (path != null && path.degrees() > 0) ? path.degrees() : 2;
            } else {
                var randomChallenge = dailyService.getRandomChallenge();
                startActor = randomChallenge.startActor();
                targetActor = randomChallenge.targetActor();
                optimalHops = randomChallenge.optimalDegrees();
            }

            String duelId = UUID.randomUUID().toString().substring(0, 8);
            String now = Instant.now().toString();

            Map<String, AttributeValue> item = new HashMap<>();
            item.put("PK", AttributeValue.fromS("DUEL#" + duelId));
            item.put("SK", AttributeValue.fromS("METADATA"));
            item.put("Type", AttributeValue.fromS("DUEL"));
            item.put("duelId", AttributeValue.fromS(duelId));
            item.put("hostUserId", AttributeValue.fromS(hostUserId));
            item.put("hostUsername", AttributeValue.fromS(hostUsername));
            item.put("startActorId", AttributeValue.fromS(startActor.id()));
            item.put("startActorName", AttributeValue.fromS(startActor.name()));
            if (startActor.profilePath() != null) {
                item.put("startActorImage", AttributeValue.fromS(startActor.profilePath()));
            }
            item.put("targetActorId", AttributeValue.fromS(targetActor.id()));
            item.put("targetActorName", AttributeValue.fromS(targetActor.name()));
            if (targetActor.profilePath() != null) {
                item.put("targetActorImage", AttributeValue.fromS(targetActor.profilePath()));
            }
            item.put("optimalHops", AttributeValue.fromN(String.valueOf(optimalHops)));
            item.put("hostLiveMoves", AttributeValue.fromN("0"));
            item.put("hostCurrentActor", AttributeValue.fromS(startActor.name()));
            item.put("hostLastAction", AttributeValue.fromS("Waiting in Lobby"));
            item.put("status", AttributeValue.fromS("WAITING"));
            item.put("createdAt", AttributeValue.fromS(now));
            item.put("updatedAt", AttributeValue.fromS(now));

            dynamoDbClient.putItem(PutItemRequest.builder()
                    .tableName(tableName)
                    .item(item)
                    .build());

            return response(201, mapToDuelResponse(item));
        } catch (Exception e) {
            log.error("Failed to create duel: {}", e.getMessage(), e);
            return response(500, Map.of("error", "Failed to create duel: " + e.getMessage()));
        }
    }

    private APIGatewayProxyResponseEvent handleGetDuel(String duelId) {
        if (dynamoDbClient == null) {
            return response(500, Map.of("error", "Database not configured"));
        }

        try {
            String safeDuelId = duelId != null ? duelId.trim().toLowerCase() : "";
            var res = dynamoDbClient.getItem(GetItemRequest.builder()
                    .tableName(tableName)
                    .key(Map.of(
                            "PK", AttributeValue.fromS("DUEL#" + safeDuelId),
                            "SK", AttributeValue.fromS("METADATA")
                    ))
                    .build());

            if (!res.hasItem() || res.item() == null || res.item().isEmpty()) {
                return response(404, Map.of("error", "Duel lobby not found"));
            }

            DuelResponse duel = mapToDuelResponse(res.item());
            return response(200, duel);
        } catch (Exception e) {
            log.error("Failed to fetch duel {}: {}", duelId, e.getMessage(), e);
            return response(500, Map.of("error", "Failed to fetch duel: " + e.getMessage()));
        }
    }

    private APIGatewayProxyResponseEvent handleJoinDuel(String duelId, APIGatewayProxyRequestEvent request) {
        if (dynamoDbClient == null) {
            return response(500, Map.of("error", "Database not configured"));
        }

        try {
            String safeDuelId = duelId != null ? duelId.trim().toLowerCase() : "";
            var getRes = dynamoDbClient.getItem(GetItemRequest.builder()
                    .tableName(tableName)
                    .key(Map.of(
                            "PK", AttributeValue.fromS("DUEL#" + safeDuelId),
                            "SK", AttributeValue.fromS("METADATA")
                    ))
                    .build());

            if (!getRes.hasItem() || getRes.item() == null || getRes.item().isEmpty()) {
                return response(404, Map.of("error", "Duel lobby not found"));
            }

            Map<String, AttributeValue> item = new HashMap<>(getRes.item());
            AuthenticatedUser authUser = extractAuthenticatedUser(request);

            Map<String, Object> body = (request.getBody() != null && !request.getBody().isBlank())
                    ? objectMapper.readValue(request.getBody(), Map.class)
                    : Map.of();

            String guestUserId = (body.containsKey("guestUserId") && body.get("guestUserId") != null && !body.get("guestUserId").toString().isBlank())
                    ? body.get("guestUserId").toString().trim()
                    : (authUser != null ? authUser.userId() : "guest-" + UUID.randomUUID().toString().substring(0, 8));

            String guestUsername = (body.containsKey("guestUsername") && body.get("guestUsername") != null && !body.get("guestUsername").toString().isBlank())
                    ? body.get("guestUsername").toString().trim()
                    : (authUser != null ? authUser.username() : "Opponent Cinephile");

            String now = Instant.now().toString();
            String startActorName = item.containsKey("startActorName") ? item.get("startActorName").s() : "Start Star";

            String existingGuestId = item.containsKey("guestUserId") ? item.get("guestUserId").s() : null;
            if (existingGuestId == null || existingGuestId.isBlank() || existingGuestId.equals(guestUserId)) {
                item.put("guestUserId", AttributeValue.fromS(guestUserId));
                item.put("guestUsername", AttributeValue.fromS(guestUsername));
                item.put("guestLiveMoves", AttributeValue.fromN("0"));
                item.put("guestCurrentActor", AttributeValue.fromS(startActorName));
                item.put("guestLastAction", AttributeValue.fromS("Ready at " + startActorName));
                item.put("hostLastAction", AttributeValue.fromS("Ready at " + startActorName));
                item.put("status", AttributeValue.fromS("IN_PROGRESS"));
                if (!item.containsKey("countdownStartedAt")) {
                    item.put("countdownStartedAt", AttributeValue.fromN(String.valueOf(System.currentTimeMillis())));
                }
                item.put("updatedAt", AttributeValue.fromS(now));

                dynamoDbClient.putItem(PutItemRequest.builder()
                        .tableName(tableName)
                        .item(item)
                        .build());
            }

            return response(200, mapToDuelResponse(item));
        } catch (Exception e) {
            log.error("Failed to join duel {}: {}", duelId, e.getMessage(), e);
            return response(500, Map.of("error", "Failed to join duel: " + e.getMessage()));
        }
    }

    private APIGatewayProxyResponseEvent handleUpdateDuelProgress(String duelId, APIGatewayProxyRequestEvent request) {
        if (dynamoDbClient == null) {
            return response(500, Map.of("error", "Database not configured"));
        }

        try {
            String safeDuelId = duelId != null ? duelId.trim().toLowerCase() : "";
            var getRes = dynamoDbClient.getItem(GetItemRequest.builder()
                    .tableName(tableName)
                    .key(Map.of(
                            "PK", AttributeValue.fromS("DUEL#" + safeDuelId),
                            "SK", AttributeValue.fromS("METADATA")
                    ))
                    .build());

            if (!getRes.hasItem() || getRes.item() == null || getRes.item().isEmpty()) {
                return response(404, Map.of("error", "Duel lobby not found"));
            }

            Map<String, AttributeValue> item = new HashMap<>(getRes.item());
            UpdateDuelProgressRequest progReq = objectMapper.readValue(request.getBody(), UpdateDuelProgressRequest.class);

            String hostUserId = item.containsKey("hostUserId") ? item.get("hostUserId").s() : "";
            String guestUserId = item.containsKey("guestUserId") ? item.get("guestUserId").s() : "";

            boolean isHost;
            if ("HOST".equalsIgnoreCase(progReq.role())) {
                isHost = true;
            } else if ("GUEST".equalsIgnoreCase(progReq.role())) {
                isHost = false;
            } else {
                String pid = progReq.playerId();
                isHost = pid != null && (pid.equals(hostUserId) || (!guestUserId.isEmpty() && !pid.equals(guestUserId)));
            }

            if (isHost) {
                item.put("hostLiveMoves", AttributeValue.fromN(String.valueOf(progReq.currentMoves())));
                if (progReq.currentActorName() != null && !progReq.currentActorName().isBlank()) {
                    item.put("hostCurrentActor", AttributeValue.fromS(progReq.currentActorName()));
                }
                if (progReq.lastAction() != null && !progReq.lastAction().isBlank()) {
                    item.put("hostLastAction", AttributeValue.fromS(progReq.lastAction()));
                }
                if (progReq.emote() != null) {
                    item.put("hostEmote", AttributeValue.fromS(progReq.emote()));
                }
            } else {
                item.put("guestLiveMoves", AttributeValue.fromN(String.valueOf(progReq.currentMoves())));
                if (progReq.currentActorName() != null && !progReq.currentActorName().isBlank()) {
                    item.put("guestCurrentActor", AttributeValue.fromS(progReq.currentActorName()));
                }
                if (progReq.lastAction() != null && !progReq.lastAction().isBlank()) {
                    item.put("guestLastAction", AttributeValue.fromS(progReq.lastAction()));
                }
                if (progReq.emote() != null) {
                    item.put("guestEmote", AttributeValue.fromS(progReq.emote()));
                }
            }

            item.put("updatedAt", AttributeValue.fromS(Instant.now().toString()));

            dynamoDbClient.putItem(PutItemRequest.builder()
                    .tableName(tableName)
                    .item(item)
                    .build());

            return response(200, mapToDuelResponse(item));
        } catch (Exception e) {
            log.error("Failed to update duel progress {}: {}", duelId, e.getMessage(), e);
            return response(500, Map.of("error", "Failed to update duel progress: " + e.getMessage()));
        }
    }

    private APIGatewayProxyResponseEvent handleSubmitDuel(String duelId, APIGatewayProxyRequestEvent request) {
        if (dynamoDbClient == null) {
            return response(500, Map.of("error", "Database not configured"));
        }

        try {
            String safeDuelId = duelId != null ? duelId.trim().toLowerCase() : "";
            var getRes = dynamoDbClient.getItem(GetItemRequest.builder()
                    .tableName(tableName)
                    .key(Map.of(
                            "PK", AttributeValue.fromS("DUEL#" + safeDuelId),
                            "SK", AttributeValue.fromS("METADATA")
                    ))
                    .build());

            if (!getRes.hasItem() || getRes.item() == null || getRes.item().isEmpty()) {
                return response(404, Map.of("error", "Duel lobby not found"));
            }

            Map<String, AttributeValue> item = new HashMap<>(getRes.item());
            SubmitDuelScoreRequest subReq = objectMapper.readValue(request.getBody(), SubmitDuelScoreRequest.class);
            AuthenticatedUser authUser = extractAuthenticatedUser(request);

            String playerId = (subReq.playerId() != null && !subReq.playerId().isBlank())
                    ? subReq.playerId()
                    : (authUser != null ? authUser.userId() : null);

            String hostUserId = item.containsKey("hostUserId") ? item.get("hostUserId").s() : "";
            String guestUserId = item.containsKey("guestUserId") ? item.get("guestUserId").s() : "";

            boolean isHost;
            if ("HOST".equalsIgnoreCase(subReq.role())) {
                isHost = true;
            } else if ("GUEST".equalsIgnoreCase(subReq.role())) {
                isHost = false;
            } else {
                isHost = playerId != null && (playerId.equals(hostUserId) || (!guestUserId.isEmpty() && !playerId.equals(guestUserId)));
            }

            boolean forfeited = Boolean.TRUE.equals(subReq.forfeited());
            String now = Instant.now().toString();
            String targetActorName = item.containsKey("targetActorName") ? item.get("targetActorName").s() : "Target";

            if (isHost) {
                item.put("hostMoves", AttributeValue.fromN(String.valueOf(subReq.moves())));
                item.put("hostLiveMoves", AttributeValue.fromN(String.valueOf(subReq.moves())));
                item.put("hostDurationSeconds", AttributeValue.fromN(String.valueOf(subReq.durationSeconds())));
                item.put("hostForfeited", AttributeValue.fromBool(forfeited));
                item.put("hostCurrentActor", AttributeValue.fromS(forfeited ? "Forfeited" : targetActorName));
                item.put("hostLastAction", AttributeValue.fromS(
                        forfeited ? "🏳️ Gave Up" : "🏁 Finished in " + subReq.moves() + " hops (" + subReq.durationSeconds() + "s)!"));
                if (subReq.pathSummary() != null && !subReq.pathSummary().isBlank()) {
                    item.put("hostPathSummary", AttributeValue.fromS(subReq.pathSummary()));
                }
            } else {
                item.put("guestMoves", AttributeValue.fromN(String.valueOf(subReq.moves())));
                item.put("guestLiveMoves", AttributeValue.fromN(String.valueOf(subReq.moves())));
                item.put("guestDurationSeconds", AttributeValue.fromN(String.valueOf(subReq.durationSeconds())));
                item.put("guestForfeited", AttributeValue.fromBool(forfeited));
                item.put("guestCurrentActor", AttributeValue.fromS(forfeited ? "Forfeited" : targetActorName));
                item.put("guestLastAction", AttributeValue.fromS(
                        forfeited ? "🏳️ Gave Up" : "🏁 Finished in " + subReq.moves() + " hops (" + subReq.durationSeconds() + "s)!"));
                if (subReq.pathSummary() != null && !subReq.pathSummary().isBlank()) {
                    item.put("guestPathSummary", AttributeValue.fromS(subReq.pathSummary()));
                }
                if ((guestUserId == null || guestUserId.isBlank()) && playerId != null) {
                    item.put("guestUserId", AttributeValue.fromS(playerId));
                    if (subReq.playerName() != null) {
                        item.put("guestUsername", AttributeValue.fromS(subReq.playerName()));
                    }
                }
            }

            Integer hostMoves = item.containsKey("hostMoves") ? Integer.parseInt(item.get("hostMoves").n()) : null;
            Long hostDuration = item.containsKey("hostDurationSeconds") ? Long.parseLong(item.get("hostDurationSeconds").n()) : null;
            boolean hostForfeit = item.containsKey("hostForfeited") && Boolean.TRUE.equals(item.get("hostForfeited").bool());

            Integer guestMoves = item.containsKey("guestMoves") ? Integer.parseInt(item.get("guestMoves").n()) : null;
            Long guestDuration = item.containsKey("guestDurationSeconds") ? Long.parseLong(item.get("guestDurationSeconds").n()) : null;
            boolean guestForfeit = item.containsKey("guestForfeited") && Boolean.TRUE.equals(item.get("guestForfeited").bool());

            String status = "IN_PROGRESS";
            String winnerId = null;

            boolean bothFinished = (hostMoves != null && guestMoves != null);
            boolean eitherForfeited = (hostForfeit || guestForfeit);

            if (bothFinished || eitherForfeited) {
                status = "COMPLETED";
                String effectiveHostId = item.get("hostUserId").s();
                String effectiveGuestId = item.containsKey("guestUserId") ? item.get("guestUserId").s() : "guest";

                if (hostForfeit && guestForfeit) {
                    winnerId = "TIE";
                } else if (hostForfeit) {
                    winnerId = effectiveGuestId;
                } else if (guestForfeit) {
                    winnerId = effectiveHostId;
                } else if (hostMoves != null && guestMoves != null) {
                    if (hostMoves < guestMoves) {
                        winnerId = effectiveHostId;
                    } else if (guestMoves < hostMoves) {
                        winnerId = effectiveGuestId;
                    } else {
                        if (hostDuration != null && guestDuration != null) {
                            if (hostDuration < guestDuration) {
                                winnerId = effectiveHostId;
                            } else if (guestDuration < hostDuration) {
                                winnerId = effectiveGuestId;
                            } else {
                                winnerId = "TIE";
                            }
                        } else {
                            winnerId = "TIE";
                        }
                    }
                }
            }

            item.put("status", AttributeValue.fromS(status));
            if (winnerId != null) {
                item.put("winnerId", AttributeValue.fromS(winnerId));
            }
            item.put("updatedAt", AttributeValue.fromS(now));

            dynamoDbClient.putItem(PutItemRequest.builder()
                    .tableName(tableName)
                    .item(item)
                    .build());

            return response(200, mapToDuelResponse(item));
        } catch (Exception e) {
            log.error("Failed to submit duel score {}: {}", duelId, e.getMessage(), e);
            return response(500, Map.of("error", "Failed to submit duel score: " + e.getMessage()));
        }
    }

    private APIGatewayProxyResponseEvent handleRematchDuel(String duelId, APIGatewayProxyRequestEvent request) {
        if (dynamoDbClient == null) {
            return response(500, Map.of("error", "Database not configured"));
        }

        try {
            String safeDuelId = duelId != null ? duelId.trim().toLowerCase() : "";
            var getRes = dynamoDbClient.getItem(GetItemRequest.builder()
                    .tableName(tableName)
                    .key(Map.of(
                            "PK", AttributeValue.fromS("DUEL#" + safeDuelId),
                            "SK", AttributeValue.fromS("METADATA")
                    ))
                    .build());

            if (!getRes.hasItem() || getRes.item() == null || getRes.item().isEmpty()) {
                return response(404, Map.of("error", "Original duel not found"));
            }

            Map<String, AttributeValue> oldItem = new HashMap<>(getRes.item());

            if (oldItem.containsKey("nextDuelId") && oldItem.get("nextDuelId").s() != null && !oldItem.get("nextDuelId").s().isBlank()) {
                return handleGetDuel(oldItem.get("nextDuelId").s());
            }

            CreateDuelRequest req = (request.getBody() != null && !request.getBody().isBlank())
                    ? objectMapper.readValue(request.getBody(), CreateDuelRequest.class)
                    : new CreateDuelRequest(null, null, null);

            Actor startActor;
            Actor targetActor;
            int optimalHops;

            if (req.startActorId() != null && !req.startActorId().isBlank()
                    && req.targetActorId() != null && !req.targetActorId().isBlank()) {
                startActor = dataProvider.findActorById(req.startActorId())
                        .orElse(new Actor(req.startActorId(), req.startActorName() != null ? req.startActorName() : "Unknown", 0.0, req.startActorImage()));
                targetActor = dataProvider.findActorById(req.targetActorId())
                        .orElse(new Actor(req.targetActorId(), req.targetActorName() != null ? req.targetActorName() : "Unknown", 0.0, req.targetActorImage()));
                ShortestPathResult path = bfsFinder.findShortestPath(req.startActorId(), req.targetActorId());
                optimalHops = (path != null && path.degrees() > 0) ? path.degrees() : 2;
            } else {
                var randomChallenge = dailyService.getRandomChallenge();
                startActor = randomChallenge.startActor();
                targetActor = randomChallenge.targetActor();
                optimalHops = randomChallenge.optimalDegrees();
            }

            String newDuelId = UUID.randomUUID().toString().substring(0, 8);
            String now = Instant.now().toString();
            long countdownStart = System.currentTimeMillis();

            String hostUserId = oldItem.containsKey("hostUserId") ? oldItem.get("hostUserId").s() : "host";
            String hostUsername = oldItem.containsKey("hostUsername") ? oldItem.get("hostUsername").s() : "Host";
            String guestUserId = oldItem.containsKey("guestUserId") ? oldItem.get("guestUserId").s() : null;
            String guestUsername = oldItem.containsKey("guestUsername") ? oldItem.get("guestUsername").s() : null;

            Map<String, AttributeValue> newItem = new HashMap<>();
            newItem.put("PK", AttributeValue.fromS("DUEL#" + newDuelId));
            newItem.put("SK", AttributeValue.fromS("METADATA"));
            newItem.put("Type", AttributeValue.fromS("DUEL"));
            newItem.put("duelId", AttributeValue.fromS(newDuelId));
            newItem.put("hostUserId", AttributeValue.fromS(hostUserId));
            newItem.put("hostUsername", AttributeValue.fromS(hostUsername));
            if (guestUserId != null) {
                newItem.put("guestUserId", AttributeValue.fromS(guestUserId));
            }
            if (guestUsername != null) {
                newItem.put("guestUsername", AttributeValue.fromS(guestUsername));
            }
            newItem.put("startActorId", AttributeValue.fromS(startActor.id()));
            newItem.put("startActorName", AttributeValue.fromS(startActor.name()));
            if (startActor.profilePath() != null) {
                newItem.put("startActorImage", AttributeValue.fromS(startActor.profilePath()));
            }
            newItem.put("targetActorId", AttributeValue.fromS(targetActor.id()));
            newItem.put("targetActorName", AttributeValue.fromS(targetActor.name()));
            if (targetActor.profilePath() != null) {
                newItem.put("targetActorImage", AttributeValue.fromS(targetActor.profilePath()));
            }
            newItem.put("optimalHops", AttributeValue.fromN(String.valueOf(optimalHops)));
            newItem.put("hostLiveMoves", AttributeValue.fromN("0"));
            newItem.put("hostCurrentActor", AttributeValue.fromS(startActor.name()));
            newItem.put("hostLastAction", AttributeValue.fromS("Rematch Ready!"));
            newItem.put("guestLiveMoves", AttributeValue.fromN("0"));
            newItem.put("guestCurrentActor", AttributeValue.fromS(startActor.name()));
            newItem.put("guestLastAction", AttributeValue.fromS("Rematch Ready!"));
            newItem.put("status", AttributeValue.fromS(guestUserId != null ? "IN_PROGRESS" : "WAITING"));
            newItem.put("countdownStartedAt", AttributeValue.fromN(String.valueOf(countdownStart)));
            newItem.put("createdAt", AttributeValue.fromS(now));
            newItem.put("updatedAt", AttributeValue.fromS(now));

            dynamoDbClient.putItem(PutItemRequest.builder()
                    .tableName(tableName)
                    .item(newItem)
                    .build());

            oldItem.put("nextDuelId", AttributeValue.fromS(newDuelId));
            oldItem.put("updatedAt", AttributeValue.fromS(now));
            dynamoDbClient.putItem(PutItemRequest.builder()
                    .tableName(tableName)
                    .item(oldItem)
                    .build());

            return response(201, mapToDuelResponse(newItem));
        } catch (Exception e) {
            log.error("Failed to create rematch for duel {}: {}", duelId, e.getMessage(), e);
            return response(500, Map.of("error", "Failed to create rematch: " + e.getMessage()));
        }
    }

    private DuelResponse mapToDuelResponse(Map<String, AttributeValue> item) {
        String duelId = item.get("duelId").s();
        String hostUserId = item.containsKey("hostUserId") ? item.get("hostUserId").s() : "";
        String hostUsername = item.containsKey("hostUsername") ? item.get("hostUsername").s() : "";
        String guestUserId = item.containsKey("guestUserId") ? item.get("guestUserId").s() : null;
        String guestUsername = item.containsKey("guestUsername") ? item.get("guestUsername").s() : null;

        String startActorId = item.containsKey("startActorId") ? item.get("startActorId").s() : "";
        String startActorName = item.containsKey("startActorName") ? item.get("startActorName").s() : "";
        String startActorImage = item.containsKey("startActorImage") ? item.get("startActorImage").s() : null;

        String targetActorId = item.containsKey("targetActorId") ? item.get("targetActorId").s() : "";
        String targetActorName = item.containsKey("targetActorName") ? item.get("targetActorName").s() : "";
        String targetActorImage = item.containsKey("targetActorImage") ? item.get("targetActorImage").s() : null;

        Actor startActor = new Actor(startActorId, startActorName, 0.0, startActorImage);
        Actor targetActor = new Actor(targetActorId, targetActorName, 0.0, targetActorImage);

        int optimalHops = item.containsKey("optimalHops") ? Integer.parseInt(item.get("optimalHops").n()) : 2;

        Integer hostMoves = item.containsKey("hostMoves") ? Integer.parseInt(item.get("hostMoves").n()) : null;
        Long hostDuration = item.containsKey("hostDurationSeconds") ? Long.parseLong(item.get("hostDurationSeconds").n()) : null;
        Integer guestMoves = item.containsKey("guestMoves") ? Integer.parseInt(item.get("guestMoves").n()) : null;
        Long guestDuration = item.containsKey("guestDurationSeconds") ? Long.parseLong(item.get("guestDurationSeconds").n()) : null;

        Integer hostLiveMoves = item.containsKey("hostLiveMoves") ? Integer.parseInt(item.get("hostLiveMoves").n()) : 0;
        String hostCurrentActor = item.containsKey("hostCurrentActor") ? item.get("hostCurrentActor").s() : startActorName;
        String hostLastAction = item.containsKey("hostLastAction") ? item.get("hostLastAction").s() : null;
        String hostEmote = item.containsKey("hostEmote") ? item.get("hostEmote").s() : null;
        String hostPathSummary = item.containsKey("hostPathSummary") ? item.get("hostPathSummary").s() : null;
        Boolean hostForfeited = item.containsKey("hostForfeited") ? item.get("hostForfeited").bool() : false;

        Integer guestLiveMoves = item.containsKey("guestLiveMoves") ? Integer.parseInt(item.get("guestLiveMoves").n()) : 0;
        String guestCurrentActor = item.containsKey("guestCurrentActor") ? item.get("guestCurrentActor").s() : startActorName;
        String guestLastAction = item.containsKey("guestLastAction") ? item.get("guestLastAction").s() : null;
        String guestEmote = item.containsKey("guestEmote") ? item.get("guestEmote").s() : null;
        String guestPathSummary = item.containsKey("guestPathSummary") ? item.get("guestPathSummary").s() : null;
        Boolean guestForfeited = item.containsKey("guestForfeited") ? item.get("guestForfeited").bool() : false;

        Long countdownStartedAt = item.containsKey("countdownStartedAt") ? Long.parseLong(item.get("countdownStartedAt").n()) : null;
        String nextDuelId = item.containsKey("nextDuelId") ? item.get("nextDuelId").s() : null;

        String status = item.containsKey("status") ? item.get("status").s() : "WAITING";
        String winnerId = item.containsKey("winnerId") ? item.get("winnerId").s() : null;
        String createdAt = item.containsKey("createdAt") ? item.get("createdAt").s() : "";
        String updatedAt = item.containsKey("updatedAt") ? item.get("updatedAt").s() : "";

        return new DuelResponse(
                duelId,
                hostUserId,
                hostUsername,
                guestUserId,
                guestUsername,
                startActor,
                targetActor,
                optimalHops,
                hostMoves,
                hostDuration,
                guestMoves,
                guestDuration,
                hostLiveMoves,
                hostCurrentActor,
                hostLastAction,
                hostEmote,
                hostPathSummary,
                hostForfeited,
                guestLiveMoves,
                guestCurrentActor,
                guestLastAction,
                guestEmote,
                guestPathSummary,
                guestForfeited,
                countdownStartedAt,
                nextDuelId,
                status,
                winnerId,
                createdAt,
                updatedAt
        );
    }

    private String getHeader(APIGatewayProxyRequestEvent request, String headerName) {
        if (request.getHeaders() == null) return null;
        for (Map.Entry<String, String> entry : request.getHeaders().entrySet()) {
            if (entry.getKey().equalsIgnoreCase(headerName)) {
                return entry.getValue();
            }
        }
        return null;
    }

    private APIGatewayProxyResponseEvent response(int statusCode, Object body) {
        try {
            return responseRaw(statusCode, objectMapper.writeValueAsString(body));
        } catch (Exception e) {
            return responseRaw(500, "{\"error\":\"Serialization failure\"}");
        }
    }

    private APIGatewayProxyResponseEvent responseRaw(int statusCode, String json) {
        Map<String, String> headers = Map.of(
                "Content-Type", "application/json",
                "Access-Control-Allow-Origin", "*",
                "Access-Control-Allow-Methods", "GET, POST, OPTIONS",
                "Access-Control-Allow-Headers", "Content-Type, Idempotency-Key, Authorization"
        );
        return new APIGatewayProxyResponseEvent()
                .withStatusCode(statusCode)
                .withHeaders(headers)
                .withBody(json);
    }
}
