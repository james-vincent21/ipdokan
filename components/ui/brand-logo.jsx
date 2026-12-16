// The IP DOKAN wordmark in two colourways: blue "DOKAN" for light pages and
// white "DOKAN" for dark ones. Both are rendered and CSS (globals.css) hides
// the one that does not match html[data-theme], so there is no flash when the
// theme script runs before hydration.
export default function BrandLogo({ className = "", alt = "IP DOKAN", ...rest }) {
  const cls = className ? `${className} ` : "";
  return (
    <>
      <img className={`${cls}logo-on-light`} src="/ip-dokan-logo.svg" alt={alt} width="836" height="180" {...rest} />
      <img className={`${cls}logo-on-dark`} src="/ip-dokan-logo-dark.svg" alt={alt} width="836" height="180" {...rest} />
    </>
  );
}
