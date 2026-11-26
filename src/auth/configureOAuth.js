import esriConfig from "@arcgis/core/config.js";
import esriId from "@arcgis/core/identity/IdentityManager.js";
import OAuthInfo from "@arcgis/core/identity/OAuthInfo.js";

/**
 * @param {Object} config
 * @param {string} [config.portalUrl]
 * @param {string} config.appId
 * @param {boolean} [config.popup] If true, you'll need to implement oauth callback logic manually.
 *   See: https://github.com/Esri/jsapi-resources/tree/main/oauth
 */
export function configureOAuth({ portalUrl, appId, popup = false }) {
  if (portalUrl) {
    esriConfig.portalUrl = portalUrl;
  }

  const oAuthInfo = new OAuthInfo({
    appId,
    portalUrl,
    popup,
  });

  esriId.registerOAuthInfos([oAuthInfo]);
}
