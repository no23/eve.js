/**
 * MachoNet Service
 *
 * Handles initial server info queries from the client.
 * This is one of the first services called after handshake.
 * The client calls machoNet.GetInitVals() to get server configuration.
 *
 * Based on NetService.cpp in EVEmu.
 */

const path = require("path");
const BaseService = require(path.join(__dirname, "../baseService"));
const log = require(path.join(__dirname, "../../utils/logger"));
const { buildGlobalConfigDict } = require(path.join(
  __dirname,
  "./globalConfig",
));

class MachoNetService extends BaseService {
  constructor() {
    super("machoNet");
  }

  /**
   * GetInitVals — returns initial server values
   *
   * From NetService.cpp: Returns [serviceInfo, emptyDict]
   * serviceInfo is a dict mapping service names to their access level.
   * The client uses this at ServiceCallGPCS.py:197 to know where
   * to route service calls:
   *   where = self.machoNet.serviceInfo[service]
   *
   * Access levels from C++:
   *   None   = direct call (unbound services)
   *   "location" / "locationPreferred" / "solarsystem" / "solarsystem2"
   *   "station" / "character" / "corporation" / "bulk"
   */
  getServiceInfoDict() {
    return {
      type: "dict",
      entries: [
        ["machoNet", null],
        ["config", null],
        ["objectCaching", null],
        ["alert", null],
        ["authentication", null],
        ["account", null],
        ["storeManager", null],
        ["vaultManager", null],
        ["FastCheckoutService", null],
        ["kiringMgr", null],
        ["charUnboundMgr", null],
        ["charMgr", null],
        ["home_station", null],
        ["homestation", null],
        ["homeStation", null],
        ["corpRegistry", null],
        ["allianceRegistry", null],
        ["corpmgr", null],
        ["corpRecProxy", null],
        ["fwCharacterEnlistmentMgr", null],
        ["corpStationMgr", null],
        ["officeManager", null],
        ["itemLocking", null],
        ["stationSvc", null],
        ["station", "station"],
        ["ship", "station"],
        ["map", null],
        ["marketProxy", null],
        ["structureDirectory", null],
        ["structureDeployment", null],
        ["structureControl", null],
        ["structureDocking", null],
        ["structureHangarViewMgr", null],
        ["fwWarzoneSolarsystem", null],
        ["beyonce", "solarsystem2"],
        ["miningScanMgr", null],
        ["characterMiningLedger", null],
        ["corpMiningLedger", null],
        ["inSpaceCompressionMgr", null],
        ["structureCompressionMgr", null],
        ["dogmaIM", "character"],
        ["invbroker", "station"],
        ["charFittingMgr", null],
        ["corpFittingMgr", null],
        ["LSC", null],
        ["onlineStatus", null],
        ["billMgr", null],
        ["corporationSvc", null],
        ["voteManager", null],
        ["warRegistry", null],
        ["warStatisticMgr", null],
        ["warsInfoMgr", null],
        ["mutualWarInviteMgr", null],
        ["peaceTreatyMgr", null],
        ["lookupSvc", null],
        ["certificateMgr", null],
        ["tutorialSvc", null],
        ["agentMgr", null],
        ["bookmarkMgr", null],
        ["standing2", null],
        ["dungeonExplorationMgr", null],
        ["userSvc", null],
        ["structureGuests", null],
        ["skillMgr", null],
        ["skillMgr2", null],
        ["skillHandler", null],
        ["contractMgr", null],
        ["blueprintManager", null],
        ["repairSvc", "station"],
        ["repackagingSvc", null],
        ["reprocessingSvc", "station"],
        ["insuranceSvc", "station"],
        ["jumpCloneSvc", null],
        ["LPSvc", "station"],
        ["LPStoreMgr", "station"],
        ["publicGatewaySvc", null],
        ["slash", null],
        ["subscriptionMgr", null],
        ["raffleProxy", null],
        ["raffleMgr", null],
        ["loginCampaignManager", null],
        ["seasonalLoginCampaignManager", null],
      ],
    };
  }

  Handle_GetInitVals(args, session) {
    log.info("[MachoNet] GetInitVals");
    // Return [serviceInfo, globalConfig]
    // globalConfig is used by client for things like:
    //   machoNet.GetGlobalConfig().get('imageserverurl') - portrait/logo image server
    //   machoNet.GetGlobalConfig().get('defaultPortraitSaveSize') - portrait save size
    return [this.getServiceInfoDict(), buildGlobalConfigDict()];
  }

  Handle_GetServiceInfo(args, session) {
    log.debug("[MachoNet] GetServiceInfo");
    return this.getServiceInfoDict();
  }

  Handle_GetServiceInfoExtended(args, session) {
    log.debug("[MachoNet] GetServiceInfoExtended");

    if (!this.serviceManager) {
      log.warn("[MachoNet] ServiceManager not available");
      return {};
    }

    const services = [];
    
    // Iterate over all registered services
    for (const [name, service] of this.serviceManager._services) {
      const methods = [];
      
      // Traverse prototype chain to find Handle_ methods
      let proto = Object.getPrototypeOf(service);
      while (proto && proto.constructor.name !== "Object") {
        for (const prop of Object.getOwnPropertyNames(proto)) {
          if (prop.startsWith("Handle_") && typeof service[prop] === "function") {
            try {
              // wrapper to get function source for argument checking
              const funcStr = service[prop].toString();
              // extract arguments from parenthesis
              const match = funcStr.match(/^(?:async\s+)?(?:function\s*)?.*?\(([^)]*)\)/) || funcStr.match(/^(?:async\s+)?\s*([^=\s]+)\s*=>/);
              
              let args = [];
              if (match) {
                 if (match[1]) {
                    args = match[1].split(',').map(arg => arg.trim()).filter(arg => arg);
                 } else if (match[0].includes('(')) {
                     // matched empty parens ()
                 } else {
                     // arrow function single arg
                     args = [match[1].trim()];
                 }
              }

              // Explanation for lack of types/deep structure
              // We return the JS function arguments. 
              // Usually these are (args, session) or (args).
              // The actual expected structure of 'args' (the tuple) is handled inside the function body 
              // and cannot be inspected via reflection.
              
              let returnInfo = "";
              
              // Simple heuristic to guess return type from source code
              const typeMatch = funcStr.match(/return\s*\{\s*type\s*:\s*["'](\w+)["']/);
              if (typeMatch) {
                const rawType = typeMatch[1];
                const map = {
                  long: "PyLong",
                  int: "PyInt",
                  string: "PyString",
                  bool: "PyBool",
                  float: "PyFloat",
                  dict: "PyDict",
                  list: "PyList" // rare, usually arrays are used
                };
                returnInfo = map[rawType] || `Py${rawType.charAt(0).toUpperCase() + rawType.slice(1)}`;
              } else if (/return\s*\[/.test(funcStr)) {
                returnInfo = "PyTuple";
              } else if (/return\s*["']/.test(funcStr)) {
                returnInfo = "PyString";
              } else if (/return\s*(?:true|false)/.test(funcStr)) {
                returnInfo = "PyBool";
              } else if (/return\s*null/.test(funcStr)) {
                returnInfo = "PyNone";
              }

              methods.push([prop, {
                type: "dict",
                entries: [
                  ["arguments", { type: "list", items: args }],
                  ["returns", returnInfo]
                ]
              }]);
            } catch (err) {
              methods.push([prop, { type: "dict", entries: { error: "Could not reflect on method" } }]);
            }
          }
        }
        proto = Object.getPrototypeOf(proto);
      }
      
      services.push([ name, {
        type: "dict",
        entries: methods
      }]);
    }

    return {
      type: "dict",
      entries:services
    };
  }

  /**
   * GetTime — returns the current server time as a Win32 FILETIME
   */
  Handle_GetTime(args, session) {
    log.debug("[MachoNet] GetTime");
    // Convert to Win32 FILETIME (100-nanosecond intervals since 1601-01-01)
    const now = BigInt(Date.now()) * 10000n + 116444736000000000n;
    return { type: "long", value: now };
  }

  Handle_GetClusterGameStatisticsForClient(args, session) {
    log.debug("[MachoNet] GetClusterGameStatisticsForClient");
    // V23.02 mapSvc unpacks:
    //   sol, sta, statDivisor =
    //     sm.ProxySvc('machoNet').GetClusterGameStatisticsForClient('EVE', ({}, {}, 0))
    // and then iterates sol/sta as dict-like objects while dividing by
    // statDivisor. The safe empty-state contract is therefore:
    //   ({}, {}, 1)
    return [{}, {}, 1];
  }
}

module.exports = MachoNetService;
