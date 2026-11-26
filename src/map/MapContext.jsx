import { createContext, useContext } from "react";

export const MapContext = createContext({ view: null, element: null });

/** The ready MapView (or null while loading). */
export const useMapView = () => useContext(MapContext).view;
export const useMapElement = () => useContext(MapContext).element;
