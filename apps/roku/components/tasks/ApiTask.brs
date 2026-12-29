sub init()
  m.top.functionName = "execute"
end sub

sub execute()
  operation = m.top.operation
  if operation = "bootstrap"
    loadBootstrap()
  else if operation = "live"
    loadLive()
  else if operation = "weather"
    loadWeather()
  else if operation = "presence"
    reportPresence()
  else if operation = "pairStart"
    startPairing()
  else if operation = "pairPoll"
    pollPairing()
  else if operation = "pairCancel"
    cancelPairing()
  else if operation = "session"
    loadSession()
  else if operation = "signOut"
    signOut()
  else
    m.top.response = { ok: false, message: "Unknown API operation." }
  end if
end sub

sub loadBootstrap()
  storyPath = "/api/v1/stories?limit=30"
  if m.top.category <> "" then storyPath = storyPath + "&category=" + m.top.category
  stories = apiRequest(storyPath, "GET", invalid)
  if not stories.ok
    m.top.response = { ok: false, message: stories.message }
    return
  end if
  configuration = apiRequest("/api/v1/config", "GET", invalid)
  configValue = invalid
  if configuration.ok then configValue = unwrap(configuration.payload)
  m.top.response = { ok: true, stories: unwrap(stories.payload), config: configValue }
end sub

sub loadLive()
  result = apiRequest("/api/v1/live", "GET", invalid)
  m.top.response = normalizeResult(result)
end sub

sub loadWeather()
  result = apiRequest("/api/v1/weather", "GET", invalid)
  m.top.response = normalizeResult(result)
end sub

sub reportPresence()
  deviceInfo = CreateObject("roDeviceInfo")
  body = {}
  body["eventId"] = "presence_" + deviceInfo.GetRandomUUID()
  body["installationId"] = m.top.installationId
  body["platform"] = "roku"
  body["source"] = "roku-app"
  body["product"] = "reader-roku"
  body["appVersion"] = m.top.appVersion
  body["buildNumber"] = m.top.buildNumber
  body["releaseChannel"] = m.top.releaseChannel
  body["osVersion"] = m.top.osVersion
  body["deviceClass"] = "tv"
  body["occurredAt"] = CreateObject("roDateTime").ToISOString()
  result = apiRequest("/api/v1/audience/presence", "POST", body)
  if result.ok
    m.top.response = { ok: true }
  else
    m.top.response = { ok: false, message: result.message }
  end if
end sub

sub startPairing()
  body = {}
  body["target"] = "roku"
  body["deviceName"] = "Roku"
  result = apiRequest("/api/v1/device-pairing", "POST", body)
  m.top.response = normalizeResult(result)
end sub

sub pollPairing()
  path = "/api/v1/device-pairing/" + m.top.sessionId + "/poll"
  body = {}
  body["deviceSecret"] = m.top.deviceSecret
  result = apiRequest(path, "POST", body)
  m.top.response = normalizeResult(result)
end sub

sub cancelPairing()
  body = {}
  body["deviceSecret"] = m.top.deviceSecret
  result = apiRequest("/api/v1/device-pairing/" + m.top.sessionId + "/cancel", "POST", body)
  m.top.response = { ok: result.ok }
end sub

sub signOut()
  result = apiRequest("/api/v1/device-session", "DELETE", invalid)
  m.top.response = { ok: result.ok, status: result.status }
end sub

sub loadSession()
  result = apiRequest("/api/v1/device-session", "GET", invalid)
  m.top.response = normalizeResult(result)
end sub

function normalizeResult(result as Object) as Object
  if not result.ok
    httpStatus = 0
    if result.DoesExist("status") then httpStatus = result.status
    return { ok: false, message: result.message, httpStatus: httpStatus }
  end if
  payload = unwrap(result.payload)
  if payload = invalid return { ok: false, message: "The server returned an empty response." }
  payload.ok = true
  return payload
end function

function unwrap(payload as Dynamic) as Dynamic
  if payload = invalid return invalid
  if type(payload) = "roAssociativeArray" and payload.DoesExist("data") return payload.data
  return payload
end function

function apiRequest(path as String, method as String, body as Dynamic) as Object
  transfer = CreateObject("roUrlTransfer")
  port = CreateObject("roMessagePort")
  transfer.SetMessagePort(port)
  transfer.SetCertificatesFile("common:/certs/ca-bundle.crt")
  transfer.InitClientCertificates()
  transfer.SetUrl(m.top.apiBase + path)
  transfer.RetainBodyOnError(true)
  transfer.AddHeader("Accept", "application/json")
  transfer.AddHeader("Content-Type", "application/json")
  transfer.AddHeader("X-NJC-Client", "roku")
  transfer.AddHeader("X-NJC-Capabilities", "structured-story-notes-v1")
  transfer.AddHeader("User-Agent", "NJCourier-Roku/" + m.top.appVersion)
  if m.top.accessToken <> "" transfer.AddHeader("Authorization", "Bearer " + m.top.accessToken)

  started = false
  if method = "POST"
    started = transfer.AsyncPostFromString(FormatJson(body))
  else if method = "DELETE"
    transfer.SetRequest("DELETE")
    started = transfer.AsyncGetToString()
  else
    started = transfer.AsyncGetToString()
  end if
  if not started
    print "[NJC API] request could not start: "; path
    return { ok: false, message: "The Courier could not start a network request." }
  end if

  event = Wait(10000, port)
  if event = invalid
    transfer.AsyncCancel()
    print "[NJC API] request timed out: "; path
    return { ok: false, message: "The news service took too long to respond. Please try again." }
  end if
  if type(event) <> "roUrlEvent"
    transfer.AsyncCancel()
    print "[NJC API] unexpected network event: "; type(event); " "; path
    return { ok: false, message: "The Courier received an unexpected network response." }
  end if

  status = event.GetResponseCode()
  responseText = event.GetString()
  failureReason = event.GetFailureReason()
  print "[NJC API] "; status; " "; path; " "; failureReason

  if status = 204 return { ok: true, payload: invalid, status: status }
  if responseText = invalid or responseText = ""
    return { ok: false, message: "The Courier could not reach the news service (" + status.ToStr() + ")." }
  end if

  payload = ParseJson(responseText)
  if status < 200 or status >= 300
    message = "The news service returned an error."
    if payload <> invalid and payload.DoesExist("error") and payload.error.DoesExist("message")
      message = payload.error.message
    end if
    return { ok: false, message: message, status: status }
  end if
  if payload = invalid return { ok: false, message: "The news service returned invalid data." }
  return { ok: true, payload: sanitizeForSceneGraph(payload), status: status }
end function

function sanitizeForSceneGraph(value as Dynamic) as Dynamic
  if value = invalid return ""
  valueType = type(value)
  if valueType = "roArray"
    cleanArray = []
    for each item in value
      cleanArray.Push(sanitizeForSceneGraph(item))
    end for
    return cleanArray
  end if
  if valueType = "roAssociativeArray"
    cleanObject = {}
    for each key in value
      cleanObject[key] = sanitizeForSceneGraph(value[key])
    end for
    return cleanObject
  end if
  return value
end function
